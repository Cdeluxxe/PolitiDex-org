-- -----------------------------------------------------------------------------
-- Executive Enactment Record - wave 20: Trump-only record completion, batch 3.
--    Thirty-eight second-term executive orders of President Donald J. Trump not
--    previously on file, from Executive Order 14147 through Executive Order 14220.
-- -----------------------------------------------------------------------------
-- Rolls forward from seed waves 1 through 16 on main. Changes NO schema and edits
-- no applied migration: it inserts into vr_measures, vr_measure_issues,
-- vr_positions and vr_exec_action_status only, every insert is guarded, and
-- re-applying is a no-op.
--
-- Curated source of truth: db/exec-action-seed.json. scripts/test-exec-seed.mjs
-- reads every listed wave together and asserts that every citation, date and
-- issue key in that file appears in one of them.
--
-- This batch files the next chronological unseeded second-term executive orders.
-- Numbers, signing dates, publication dates, citations, URLs and disposition
-- notes are the Federal Register document records.
--
-- Numbers, signing dates, publication dates, citations, URLs and disposition
-- notes are the Federal Register document records. The two vetoes are read from
-- GPO BILLSTATUS for the 119th Congress and the Senate veto list.
--
-- Issue rows are guarded by NOT EXISTS on (measure_id, issue_key), as in waves
-- 15 and 16, because the unique index was widened to include support_meaning.
--
-- APPEND-ONLY
-- No UPDATE, no DELETE, no ALTER.
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  m_executive_order_14147                  integer;
  m_executive_order_14148                  integer;
  m_executive_order_14152                  integer;
  m_executive_order_14158                  integer;
  m_executive_order_14161                  integer;
  m_executive_order_14166                  integer;
  m_executive_order_14167                  integer;
  m_executive_order_14170                  integer;
  m_executive_order_14172                  integer;
  m_executive_order_14174                  integer;
  m_executive_order_14175                  integer;
  m_executive_order_14176                  integer;
  m_executive_order_14177                  integer;
  m_executive_order_14179                  integer;
  m_executive_order_14180                  integer;
  m_executive_order_14181                  integer;
  m_executive_order_14183                  integer;
  m_executive_order_14185                  integer;
  m_executive_order_14188                  integer;
  m_executive_order_14189                  integer;
  m_executive_order_14196                  integer;
  m_executive_order_14197                  integer;
  m_executive_order_14198                  integer;
  m_executive_order_14199                  integer;
  m_executive_order_14200                  integer;
  m_executive_order_14202                  integer;
  m_executive_order_14203                  integer;
  m_executive_order_14204                  integer;
  m_executive_order_14205                  integer;
  m_executive_order_14207                  integer;
  m_executive_order_14208                  integer;
  m_executive_order_14209                  integer;
  m_executive_order_14211                  integer;
  m_executive_order_14213                  integer;
  m_executive_order_14215                  integer;
  m_executive_order_14217                  integer;
  m_executive_order_14219                  integer;
  m_executive_order_14220                  integer;
  pos            integer;
  u              text;
  us             text;
BEGIN

  -- -----------------------------------------------------------------------------
  -- 1. Executive Order 14147 - Ending the Weaponization of the Federal Government
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/28/2025-01900/ending-the-weaponization-of-the-federal-government';
  us := 'https://www.federalregister.gov/documents/2025/01/28/2025-01900/ending-the-weaponization-of-the-federal-government';

  SELECT id INTO m_executive_order_14147
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14147'
   LIMIT 1;

  IF m_executive_order_14147 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14147',
       'Ending the Weaponization of the Federal Government',
       'Ending the Weaponization of the Federal Government',
       'Signed 2025-01-20 and published at 90 FR 8235 on 2025-01-28. Ordered reviews of federal law enforcement and intelligence activity over the prior administration to identify and correct weaponization against perceived political opponents.',
       NULL, TIMESTAMPTZ '2025-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14147", "frCitation": "90 FR 8235", "frDocumentNumber": "2025-01900"}'::jsonb)
    RETURNING id INTO m_executive_order_14147;
  END IF;

  IF m_executive_order_14147 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14147 AND issue_key = 'justice_balance') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14147, 'justice_balance', 90, true, 'yea_supports',
         'Section 2 makes it policy to identify and correct past misconduct related to the weaponization of law enforcement and the Intelligence Community. Section 3 directs the Attorney General and the Director of National Intelligence to review those activities and recommend remedial actions.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14147 AND issue_key = 'free_speech') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14147, 'free_speech', 70, false, 'yea_supports',
         'Section 1 says activities directed at parents protesting at school board meetings and Americans who spoke out against the prior administration appeared contrary to constitutionally protected rights, and the order sets a process to correct that weaponization.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14147, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-20T00:00:00Z', u,
       'Signed Executive Order 14147 on 2025-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14147 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14147 document record, 90 FR 8235',
             us,
             'Signed 2025-01-20 and published 2025-01-28 at 90 FR 8235. The register''s disposition record for this document reads: ''See: EO 14230, March 6, 2025; EO 14237, March 14, 2025; EO 14246, March 25, 2025; EO 14263, April 9, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 2. Executive Order 14148 - Initial Rescissions of Harmful Executive Orders and Actions
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/28/2025-01901/initial-rescissions-of-harmful-executive-orders-and-actions';
  us := 'https://www.federalregister.gov/documents/2025/01/28/2025-01901/initial-rescissions-of-harmful-executive-orders-and-actions';

  SELECT id INTO m_executive_order_14148
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14148'
   LIMIT 1;

  IF m_executive_order_14148 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14148',
       'Initial Rescissions of Harmful Executive Orders and Actions',
       'Initial Rescissions of Harmful Executive Orders and Actions',
       'Signed 2025-01-20 and published at 90 FR 8237 on 2025-01-28. Revoked prior orders that embedded diversity, equity, and inclusion programs across the federal government and directed agencies to end implementation of that ideology.',
       NULL, TIMESTAMPTZ '2025-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14148", "frCitation": "90 FR 8237", "frDocumentNumber": "2025-01901"}'::jsonb)
    RETURNING id INTO m_executive_order_14148;
  END IF;

  IF m_executive_order_14148 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14148 AND issue_key = 'end_dei') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14148, 'end_dei', 100, true, 'yea_supports',
         'Section 1 criticizes the injection of diversity, equity, and inclusion into federal institutions. Section 2 revokes Executive Orders 13985, 14035, and 14091, among others. Section 3 directs agency heads to end federal implementation of DEI ideology.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14148 AND issue_key = 'climate_action') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14148, 'climate_action', 80, false, 'yea_opposes',
         'Section 1 says climate extremism overburdened businesses. Section 2 revokes Executive Orders 13990, 14008, 14027, 14030, 14037, 14057, and 14082, and withdraws outer continental shelf leasing restrictions tied to climate policy.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14148 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14148, 'border_security', 75, false, 'yea_supports',
         'Section 1 says orders to open the borders endangered the American people. Section 2 revokes Executive Order 13993 on civil immigration enforcement policies and priorities and related migration orders.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14148 AND issue_key = 'asylum_rules') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14148, 'asylum_rules', 60, false, 'yea_supports',
         'Section 2(u) revokes Executive Order 14010, which created a regional framework to manage migration and provide safe and orderly processing of asylum seekers at the United States border.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14148 AND issue_key = 'lgbtq_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14148, 'lgbtq_rights', 70, false, 'yea_opposes',
         'Section 2 revokes Executive Order 13988 on preventing discrimination on the basis of gender identity or sexual orientation, Executive Order 14021, Executive Order 14020 establishing the Gender Policy Council, and Executive Order 14075.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14148 AND issue_key = 'civil_service_control') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14148, 'civil_service_control', 65, false, 'yea_supports',
         'Section 2(o) revokes Executive Order 14003, Protecting the Federal Workforce, and later items revoke designation memoranda for acting personnel officials.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14148 AND issue_key = 'private_prisons') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14148, 'private_prisons', 55, false, 'yea_supports',
         'Section 2(q) revokes Executive Order 14006, Reforming Our Incarceration System To Eliminate the Use of Privately Operated Criminal Detention Facilities.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14148 AND issue_key = 'offshore_drilling') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14148, 'offshore_drilling', 70, false, 'yea_supports',
         'Section 2(ccc), 2(vvv), and 2(www) revoke presidential memoranda withdrawing areas of the outer continental shelf from oil or gas leasing.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14148 AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14148, 'energy_production', 70, false, 'yea_supports',
         'Section 2 revokes climate orders and the memoranda withdrawing outer continental shelf areas from oil or natural gas leasing, restoring room for domestic energy leasing.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14148 AND issue_key = 'ev_mandates') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14148, 'ev_mandates', 60, false, 'yea_opposes',
         'Section 2(kk) revokes Executive Order 14037, Strengthening American Leadership in Clean Cars and Trucks.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14148 AND issue_key = 'health_drug_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14148, 'health_drug_prices', 55, false, 'yea_opposes',
         'Section 2(zz) revokes Executive Order 14087, Lowering Prescription Drug Costs for Americans.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14148 AND issue_key = 'healthcare') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14148, 'healthcare', 55, false, 'yea_opposes',
         'Section 2(t) revokes Executive Order 14009, Strengthening Medicaid and the Affordable Care Act, and section 2(uu) revokes Executive Order 14070 on access to affordable health coverage.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14148 AND issue_key = 'voting_access') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14148, 'voting_access', 60, false, 'yea_opposes',
         'Section 2(aa) revokes Executive Order 14019, Promoting Access to the Ballot.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14148 AND issue_key = 'ai_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14148, 'ai_regulation', 65, false, 'yea_opposes',
         'Section 2(ggg) revokes Executive Order 14110, Safe, Secure, and Trustworthy Development and Use of Artificial Intelligence.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14148 AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14148, 'pandemic_preparedness', 55, false, 'yea_opposes',
         'Section 2 revokes Executive Orders 13987, 13995, 13996, 13997, and 14002 on the COVID-19 response, testing, treatment, and pandemic relief.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14148 AND issue_key = 'police_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14148, 'police_reform', 55, false, 'yea_opposes',
         'Section 2(vv) revokes Executive Order 14074, Advancing Effective, Accountable Policing and Criminal Justice Practices To Enhance Public Trust and Public Safety.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14148 AND issue_key = 'immig_legal') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14148, 'immig_legal', 50, false, 'yea_opposes',
         'Section 2(w) revokes Executive Order 14012 on legal immigration systems, and section 2(x) revokes Executive Order 14013 on refugee resettlement.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14148 AND issue_key = 'medical_freedom') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14148, 'medical_freedom', 50, false, 'yea_supports',
         'Section 2(fff) revokes Executive Order 14099, Moving Beyond COVID-19 Vaccination Requirements for Federal Workers.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14148, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-20T00:00:00Z', u,
       'Signed Executive Order 14148 on 2025-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14148 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14148 document record, 90 FR 8237',
             us,
             'Signed 2025-01-20 and published 2025-01-28 at 90 FR 8237. The register''s disposition record for this document reads: ''Revokes: EO 13985, January 20, 2021; EO 13986, January 20, 2021; EO 13987, January 20, 2021; EO 13988, January 20, 2021; EO 13989, January 20, 2021; EO 13990, January 20, 2021; EO 13992, January 20, 2021; EO 13993, January 20, 2021; EO 13995, January 21, 2021; EO 13996, January 21, 2021; EO 13997, January 21, 2021; EO 13999, January 21, 2021; EO 14000, January 21, 2021; EO 14002, January 22, 2021; EO 14003, January 22, 2021; EO 14004, January 25, 2021; EO 14006, January 26, 2021; EO 14007, January 27, 2021; EO 14008, January 27, 2021; EO 14009, January 28, 2021; EO 14010, February 2, 2021; EO 14011, February 2, 2021; EO 14012, February 2, 2021; EO 14013, February 4, 2021; EO 14015, February 14, 2021; EO 14018, February 24, 2021; EO 14019, March 7, 2021; EO 14020, March 8, 2021; EO 14021, March 8, 2021; EO 14022, April 1, 2021; EO 14023, April 9, 2021; EO 14027, May 7, 2021; EO 14029, May 14, 2021; EO 14030, May 20, 2021; EO 14031, May 28, 2021; EO 14035, June 25, 2021; EO 14037, August 5, 2021; EO 14044; EO 14045, September 13, 2021; EO 14049, October 11, 2021; EO 14050, October 19, 2021; EO 14052, November 15, 2021; EO 14055, November 18, 2021; EO 14057, December 8, 2021; EO 14060, December 15, 2021; EO 14069, March 15, 2022; EO 14070, April 5, 2022; EO 14074, May 25, 2022; EO 14075, June 15, 2022; EO 14082, September 12, 2022; EO 14084, September 30, 2022; EO 14087, October 14, 2022; EO 14089, December 13, 2022; EO 14091, February 16, 2023; Memo. of March 13, 2023; EO 14094, April 6, 2023; EO 14096, April 21, 2023; EO 14099, May 9, 2023; EO 14110, October 30, 2023; EO 14115, February 1, 2024; EO 14124, July 17, 2024; EO 14134, January 3, 2025; EO 14135, January 3, 2025; EO 14136, January 3, 2025; EO 14137, January 3, 2025; EO 14138, January 3, 2025; EO 14139, January 3, 2025; Memo. of January 3, 2025; Memo. of January 3, 2025; Memo. of January 3, 2025; Memo. of January 3, 2025; Memo. of January 3, 2025; Memo. of January 3, 2025; Memo. of January 6, 2025; Memo. of January 6, 2025; Memo. of January 14, 2025; Memo. of January 14, 2025; EO 14143, January 16, 2025 See: EO 14183, January 27, 2025; EO 14248, March 25, 2025; Memo of July 15, 2025; Notice of March 24, 2026 (91 FR 15511)''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 3. Executive Order 14152 - Holding Former Government Officials Accountable for Election Interference and Improper Disclosure of Sensitive Governmental Information
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/29/2025-01954/holding-former-government-officials-accountable-for-election-interference-and-improper-disclosure-of';
  us := 'https://www.federalregister.gov/documents/2025/01/29/2025-01954/holding-former-government-officials-accountable-for-election-interference-and-improper-disclosure-of';

  SELECT id INTO m_executive_order_14152
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14152'
   LIMIT 1;

  IF m_executive_order_14152 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14152',
       'Holding Former Government Officials Accountable for Election Interference and Improper Disclosure of Sensitive Governmental Information',
       'Holding Former Government Officials Accountable for Election Interference and Improper Disclosure of Sensitive Governmental Information',
       'Signed 2025-01-20 and published at 90 FR 8343 on 2025-01-29. Revoked security clearances of former intelligence officials tied to the 2020 laptop letter and of John Bolton, and ordered a review of intelligence involvement in that episode.',
       NULL, TIMESTAMPTZ '2025-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14152", "frCitation": "90 FR 8343", "frDocumentNumber": "2025-01954"}'::jsonb)
    RETURNING id INTO m_executive_order_14152;
  END IF;

  IF m_executive_order_14152 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14152 AND issue_key = 'election_integrity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14152, 'election_integrity', 90, true, 'yea_supports',
         'Section 1 says the letter discredited reporting on the laptop and that classified information in a memoir risked exposure. Section 3 directs the Director of National Intelligence to revoke those clearances and report on preventing intelligence personnel from influencing domestic elections.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14152 AND issue_key = 'gov_transparency') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14152, 'gov_transparency', 60, false, 'yea_supports',
         'Section 2(c) states that classified information should not be publicly disclosed in memoirs, especially those published for personal monetary gain, and the order revokes Bolton''s clearance over that disclosure.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14152, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-20T00:00:00Z', u,
       'Signed Executive Order 14152 on 2025-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14152 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14152 document record, 90 FR 8343',
             us,
             'Signed 2025-01-20 and published 2025-01-29 at 90 FR 8343. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 4. Executive Order 14158 - Establishing and Implementing the President's "Department of Government Efficiency"
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/29/2025-02005/establishing-and-implementing-the-presidents-department-of-government-efficiency';
  us := 'https://www.federalregister.gov/documents/2025/01/29/2025-02005/establishing-and-implementing-the-presidents-department-of-government-efficiency';

  SELECT id INTO m_executive_order_14158
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14158'
   LIMIT 1;

  IF m_executive_order_14158 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14158',
       'Establishing and Implementing the President''s "Department of Government Efficiency"',
       'Establishing and Implementing the President''s "Department of Government Efficiency"',
       'Signed 2025-01-20 and published at 90 FR 8441 on 2025-01-29. Established the Department of Government Efficiency by renaming the United States Digital Service and creating agency DOGE teams to carry out the DOGE agenda.',
       NULL, TIMESTAMPTZ '2025-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14158", "frCitation": "90 FR 8441", "frDocumentNumber": "2025-02005"}'::jsonb)
    RETURNING id INTO m_executive_order_14158;
  END IF;

  IF m_executive_order_14158 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14158 AND issue_key = 'doge') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14158, 'doge', 100, true, 'yea_supports',
         'Section 1 establishes the Department of Government Efficiency. Section 3 renames the United States Digital Service as the United States DOGE Service and requires each agency to establish a DOGE Team.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14158 AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14158, 'gov_waste', 70, false, 'yea_supports',
         'Section 4 directs the USDS Administrator to commence a Software Modernization Initiative to improve the quality and efficiency of government-wide software, networks, and information technology systems.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14158 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14158, 'tech_innovation', 55, false, 'yea_supports',
         'Section 4(a) directs work to improve government-wide software, promote interoperability, ensure data integrity, and facilitate responsible data collection.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14158, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-20T00:00:00Z', u,
       'Signed Executive Order 14158 on 2025-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14158 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14158 document record, 90 FR 8441',
             us,
             'Signed 2025-01-20 and published 2025-01-29 at 90 FR 8441. The register''s disposition record for this document reads: ''See: EO 14210, February 11, 2025; EO 14219, February 19, 2025; EO 14222, February 26, 2025; EO 14270, April 9, 2025; EO 14300, May 23, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 5. Executive Order 14161 - Protecting the United States From Foreign Terrorists and Other National Security and Public Safety Threats
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/30/2025-02009/protecting-the-united-states-from-foreign-terrorists-and-other-national-security-and-public-safety';
  us := 'https://www.federalregister.gov/documents/2025/01/30/2025-02009/protecting-the-united-states-from-foreign-terrorists-and-other-national-security-and-public-safety';

  SELECT id INTO m_executive_order_14161
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14161'
   LIMIT 1;

  IF m_executive_order_14161 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14161',
       'Protecting the United States From Foreign Terrorists and Other National Security and Public Safety Threats',
       'Protecting the United States From Foreign Terrorists and Other National Security and Public Safety Threats',
       'Signed 2025-01-20 and published at 90 FR 8451 on 2025-01-30. Ordered maximum vetting of aliens seeking admission or already present, and a report identifying countries whose screening gaps could warrant suspending admissions.',
       NULL, TIMESTAMPTZ '2025-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14161", "frCitation": "90 FR 8451", "frDocumentNumber": "2025-02009"}'::jsonb)
    RETURNING id INTO m_executive_order_14161;
  END IF;

  IF m_executive_order_14161 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14161 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14161, 'border_security', 90, true, 'yea_supports',
         'Section 2 directs restored screening baselines and vetting to the maximum degree possible. It also requires a report on countries whose deficient vetting could warrant a partial or full suspension of admission under the immigration statute.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14161 AND issue_key = 'deportations') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14161, 'deportations', 70, false, 'yea_supports',
         'Section 2(c) directs the Secretary of Homeland Security to take immediate steps to exclude or remove any alien described in the screening report unless doing so would inhibit a significant investigation or harm national security.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14161 AND issue_key = 'asylum_rules') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14161, 'asylum_rules', 55, false, 'yea_supports',
         'Section 3(b) directs officials to ensure safeguards prevent any refugee or stateless individual from being admitted without stringent identification verification.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14161 AND issue_key = 'immig_legal') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14161, 'immig_legal', 50, false, 'yea_opposes',
         'Section 3(c) directs evaluation of all visa programs to ensure they are not used by foreign nation-states or hostile actors to harm United States interests.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14161, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-20T00:00:00Z', u,
       'Signed Executive Order 14161 on 2025-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14161 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-30T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14161 document record, 90 FR 8451',
             us,
             'Signed 2025-01-20 and published 2025-01-30 at 90 FR 8451. The register''s disposition record for this document reads: ''See: Proc. 10949, June 4, 2025; Proc. 10949, June 4, 2025; Presidential Determination 2025-13, September 30, 2025; Proc. 10998, December 16, 2025; Presidential Determination 2026-14, May 21, 2026; Presidential Determination 2026-24, September 25, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 6. Executive Order 14166 - Application of Protecting Americans From Foreign Adversary Controlled Applications Act to TikTok
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/30/2025-02087/application-of-protecting-americans-from-foreign-adversary-controlled-applications-act-to-tiktok';
  us := 'https://www.federalregister.gov/documents/2025/01/30/2025-02087/application-of-protecting-americans-from-foreign-adversary-controlled-applications-act-to-tiktok';

  SELECT id INTO m_executive_order_14166
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14166'
   LIMIT 1;

  IF m_executive_order_14166 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14166',
       'Application of Protecting Americans From Foreign Adversary Controlled Applications Act to TikTok',
       'Application of Protecting Americans From Foreign Adversary Controlled Applications Act to TikTok',
       'Signed 2025-01-20 and published at 90 FR 8611 on 2025-01-30. Instructed the Attorney General not to enforce the foreign-adversary applications law against TikTok for 75 days, to avoid an abrupt shutdown while national security concerns were reviewed.',
       NULL, TIMESTAMPTZ '2025-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14166", "frCitation": "90 FR 8611", "frDocumentNumber": "2025-02087"}'::jsonb)
    RETURNING id INTO m_executive_order_14166;
  END IF;

  IF m_executive_order_14166 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14166 AND issue_key = 'tiktok_ban') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14166, 'tiktok_ban', 90, true, 'yea_opposes',
         'Section 1 says the administration intends to pursue a resolution that protects national security while saving a platform used by 170 million Americans. Section 2 orders the Attorney General not to enforce the Act for 75 days and not to penalize covered conduct during that period.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14166 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14166, 'china_policy', 55, false, 'yea_opposes',
         'Section 1 describes the Act as regulating applications operated by TikTok and ByteDance on national security grounds, and section 2 pauses enforcement so a resolution can be negotiated.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14166, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-20T00:00:00Z', u,
       'Signed Executive Order 14166 on 2025-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14166 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-30T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14166 document record, 90 FR 8611',
             us,
             'Signed 2025-01-20 and published 2025-01-30 at 90 FR 8611. The register''s disposition record for this document reads: ''See: EO 14258, April 4, 2025; EO 14310, June 19, 2025; EO 14350, September 16, 2025; EO 14352, September 25, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 7. Executive Order 14167 - Clarifying the Military's Role in Protecting the Territorial Integrity of the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/30/2025-02089/clarifying-the-militarys-role-in-protecting-the-territorial-integrity-of-the-united-states';
  us := 'https://www.federalregister.gov/documents/2025/01/30/2025-02089/clarifying-the-militarys-role-in-protecting-the-territorial-integrity-of-the-united-states';

  SELECT id INTO m_executive_order_14167
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14167'
   LIMIT 1;

  IF m_executive_order_14167 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14167',
       'Clarifying the Military''s Role in Protecting the Territorial Integrity of the United States',
       'Clarifying the Military''s Role in Protecting the Territorial Integrity of the United States',
       'Signed 2025-01-20 and published at 90 FR 8613 on 2025-01-30. Assigned Northern Command the mission to seal the borders and directed planning for steady southern border security against unlawful migration and smuggling.',
       NULL, TIMESTAMPTZ '2025-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14167", "frCitation": "90 FR 8613", "frDocumentNumber": "2025-02089"}'::jsonb)
    RETURNING id INTO m_executive_order_14167;
  END IF;

  IF m_executive_order_14167 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14167 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14167, 'border_security', 95, true, 'yea_supports',
         'Section 3 directs a revision of the Unified Command Plan assigning USNORTHCOM the mission to seal the borders, and adds planning requirements for steady-state southern border security.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14167 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14167, 'strong_defense', 75, false, 'yea_supports',
         'Section 2 makes it policy that the armed forces prioritize protection of sovereignty and territorial integrity along the national borders.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14167 AND issue_key = 'immig_fentanyl') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14167, 'immig_fentanyl', 70, false, 'yea_supports',
         'Section 3 lists narcotics trafficking, human smuggling and trafficking, and other criminal activities among the threats the Northern Command mission is to repel.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14167, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-20T00:00:00Z', u,
       'Signed Executive Order 14167 on 2025-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14167 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-30T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14167 document record, 90 FR 8613',
             us,
             'Signed 2025-01-20 and published 2025-01-30 at 90 FR 8613. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 8. Executive Order 14170 - Reforming the Federal Hiring Process and Restoring Merit to Government Service
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/30/2025-02094/reforming-the-federal-hiring-process-and-restoring-merit-to-government-service';
  us := 'https://www.federalregister.gov/documents/2025/01/30/2025-02094/reforming-the-federal-hiring-process-and-restoring-merit-to-government-service';

  SELECT id INTO m_executive_order_14170
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14170'
   LIMIT 1;

  IF m_executive_order_14170 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14170',
       'Reforming the Federal Hiring Process and Restoring Merit to Government Service',
       'Reforming the Federal Hiring Process and Restoring Merit to Government Service',
       'Signed 2025-01-20 and published at 90 FR 8621 on 2025-01-30. Ordered a federal hiring plan focused on merit, skill, and shorter time-to-hire, and barred hiring based on race, sex, or religion.',
       NULL, TIMESTAMPTZ '2025-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14170", "frCitation": "90 FR 8621", "frDocumentNumber": "2025-02094"}'::jsonb)
    RETURNING id INTO m_executive_order_14170;
  END IF;

  IF m_executive_order_14170 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14170 AND issue_key = 'civil_service_control') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14170, 'civil_service_control', 90, true, 'yea_supports',
         'Section 2 directs a Federal Hiring Plan that prioritizes merit and skill, prevents hiring based on race, sex, or religion, and decreases time-to-hire to under 80 days.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14170 AND issue_key = 'end_dei') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14170, 'end_dei', 75, false, 'yea_supports',
         'Section 1 says federal hiring should not be based on commitment to racial discrimination under the guise of equity or to gender identity over sex.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14170 AND issue_key = 'doge') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14170, 'doge', 50, false, 'yea_supports',
         'Section 2(a) includes the Administrator of the Department of Government Efficiency among the officials consulted on the Federal Hiring Plan, and section 2(d) calls for DOGE advice on human resources practices.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14170, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-20T00:00:00Z', u,
       'Signed Executive Order 14170 on 2025-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14170 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-30T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14170 document record, 90 FR 8621',
             us,
             'Signed 2025-01-20 and published 2025-01-30 at 90 FR 8621. The register''s disposition record for this document reads: ''See: EO 14210, February 11, 2025; EO 14356, October 15, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 9. Executive Order 14172 - Restoring Names That Honor American Greatness
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/31/2025-02096/restoring-names-that-honor-american-greatness';
  us := 'https://www.federalregister.gov/documents/2025/01/31/2025-02096/restoring-names-that-honor-american-greatness';

  SELECT id INTO m_executive_order_14172
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14172'
   LIMIT 1;

  IF m_executive_order_14172 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14172',
       'Restoring Names That Honor American Greatness',
       'Restoring Names That Honor American Greatness',
       'Signed 2025-01-20 and published at 90 FR 8629 on 2025-01-31. Directed restoration of the name Mount McKinley and renaming of the Gulf of Mexico as the Gulf of America, and set a naming policy honoring American figures.',
       NULL, TIMESTAMPTZ '2025-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14172", "frCitation": "90 FR 8629", "frDocumentNumber": "2025-02096"}'::jsonb)
    RETURNING id INTO m_executive_order_14172;
  END IF;

  IF m_executive_order_14172 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14172 AND issue_key = 'america_first') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14172, 'america_first', 70, true, 'yea_supports',
         'Section 3 directs the Secretary of the Interior to reinstate the name Mount McKinley. Section 4 directs renaming the covered continental shelf area as the Gulf of America. Section 1 sets a policy that national treasures honor American heroes.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14172 AND issue_key = 'civics_education') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14172, 'civics_education', 45, false, 'yea_supports',
         'Section 1 says it is in the national interest to promote the heritage of the Nation and ensure future generations celebrate the legacy of American heroes.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14172, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-20T00:00:00Z', u,
       'Signed Executive Order 14172 on 2025-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14172 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-31T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14172 document record, 90 FR 8629',
             us,
             'Signed 2025-01-20 and published 2025-01-31 at 90 FR 8629. The register''s disposition record for this document reads: ''See: EO 14422, August 27, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-31T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 10. Executive Order 14174 - Revocation of Certain Executive Orders
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/31/2025-02098/revocation-of-certain-executive-orders';
  us := 'https://www.federalregister.gov/documents/2025/01/31/2025-02098/revocation-of-certain-executive-orders';

  SELECT id INTO m_executive_order_14174
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14174'
   LIMIT 1;

  IF m_executive_order_14174 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14174',
       'Revocation of Certain Executive Orders',
       'Revocation of Certain Executive Orders',
       'Signed 2025-01-21 and published at 90 FR 8637 on 2025-01-31. Revoked the COVID-19 vaccination requirement for federal employees and the COVID safety protocols for federal contractors.',
       NULL, TIMESTAMPTZ '2025-01-21T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14174", "frCitation": "90 FR 8637", "frDocumentNumber": "2025-02098"}'::jsonb)
    RETURNING id INTO m_executive_order_14174;
  END IF;

  IF m_executive_order_14174 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14174 AND issue_key = 'medical_freedom') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14174, 'medical_freedom', 95, true, 'yea_supports',
         'Section 1 revokes Executive Order 14042, Ensuring Adequate COVID Safety Protocols for Federal Contractors, and Executive Order 14043, Requiring Coronavirus Disease 2019 Vaccination for Federal Employees.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14174, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-21T00:00:00Z', u,
       'Signed Executive Order 14174 on 2025-01-21. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14174 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-31T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14174 document record, 90 FR 8637',
             us,
             'Signed 2025-01-21 and published 2025-01-31 at 90 FR 8637. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-31T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 11. Executive Order 14175 - Designation of Ansar Allah as a Foreign Terrorist Organization
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/31/2025-02103/designation-of-ansar-allah-as-a-foreign-terrorist-organization';
  us := 'https://www.federalregister.gov/documents/2025/01/31/2025-02103/designation-of-ansar-allah-as-a-foreign-terrorist-organization';

  SELECT id INTO m_executive_order_14175
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14175'
   LIMIT 1;

  IF m_executive_order_14175 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14175',
       'Designation of Ansar Allah as a Foreign Terrorist Organization',
       'Designation of Ansar Allah as a Foreign Terrorist Organization',
       'Signed 2025-01-22 and published at 90 FR 8639 on 2025-01-31. Started the process of designating Ansar Allah, the Houthis, as a foreign terrorist organization and directed review of aid partners in Yemen tied to that group.',
       NULL, TIMESTAMPTZ '2025-01-22T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14175", "frCitation": "90 FR 8639", "frDocumentNumber": "2025-02103"}'::jsonb)
    RETURNING id INTO m_executive_order_14175;
  END IF;

  IF m_executive_order_14175 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14175 AND issue_key = 'yemen_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14175, 'yemen_policy', 90, true, 'yea_supports',
         'Section 3 directs a report and action on designating Ansar Allah as a foreign terrorist organization, and directs USAID to review and terminate Yemen projects tied to payments to the group.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14175 AND issue_key = 'israel_support') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14175, 'israel_support', 65, false, 'yea_supports',
         'Section 1 notes more than 300 projectiles fired at Israel since October 2023 and attacks on regional partners, and section 2 sets a policy to eliminate Ansar Allah''s capabilities.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14175 AND issue_key = 'iran_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14175, 'iran_policy', 60, false, 'yea_supports',
         'Section 1 says Ansar Allah is supported by Iran''s Islamic Revolutionary Guard Corps Quds Force, which arms and trains terrorist organizations.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14175 AND issue_key = 'usaid_foreign_aid') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14175, 'usaid_foreign_aid', 50, false, 'yea_supports',
         'Section 3(c) and 3(d) direct the USAID Administrator to identify entities with relationships to Ansar Allah and take appropriate action to terminate those projects, grants, or contracts.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14175, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-22T00:00:00Z', u,
       'Signed Executive Order 14175 on 2025-01-22. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14175 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-31T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14175 document record, 90 FR 8639',
             us,
             'Signed 2025-01-22 and published 2025-01-31 at 90 FR 8639. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-31T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 12. Executive Order 14176 - Declassification of Records Concerning the Assassinations of President John F. Kennedy, Senator Robert F. Kennedy, and the Reverend Dr. Martin Luther King, Jr.
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/31/2025-02116/declassification-of-records-concerning-the-assassinations-of-president-john-f-kennedy-senator-robert';
  us := 'https://www.federalregister.gov/documents/2025/01/31/2025-02116/declassification-of-records-concerning-the-assassinations-of-president-john-f-kennedy-senator-robert';

  SELECT id INTO m_executive_order_14176
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14176'
   LIMIT 1;

  IF m_executive_order_14176 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14176',
       'Declassification of Records Concerning the Assassinations of President John F. Kennedy, Senator Robert F. Kennedy, and the Reverend Dr. Martin Luther King, Jr.',
       'Declassification of Records Concerning the Assassinations of President John F. Kennedy, Senator Robert F. Kennedy, and the Reverend Dr. Martin Luther King, Jr.',
       'Signed 2025-01-23 and published at 90 FR 8641 on 2025-01-31. Ordered plans for the full release of federal records on the assassinations of President John F. Kennedy, Senator Robert F. Kennedy, and the Reverend Dr. Martin Luther King, Jr.',
       NULL, TIMESTAMPTZ '2025-01-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14176", "frCitation": "90 FR 8641", "frDocumentNumber": "2025-02116"}'::jsonb)
    RETURNING id INTO m_executive_order_14176;
  END IF;

  IF m_executive_order_14176 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14176 AND issue_key = 'gov_transparency') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14176, 'gov_transparency', 95, true, 'yea_supports',
         'Section 1 says the families and the American people deserve transparency and that continued redaction of Kennedy assassination records is not in the public interest. Section 2 directs plans for full and complete release of those records.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14176, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-23T00:00:00Z', u,
       'Signed Executive Order 14176 on 2025-01-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14176 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-31T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14176 document record, 90 FR 8641',
             us,
             'Signed 2025-01-23 and published 2025-01-31 at 90 FR 8641. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-31T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 13. Executive Order 14177 - President's Council of Advisors on Science and Technology
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/31/2025-02121/presidents-council-of-advisors-on-science-and-technology';
  us := 'https://www.federalregister.gov/documents/2025/01/31/2025-02121/presidents-council-of-advisors-on-science-and-technology';

  SELECT id INTO m_executive_order_14177
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14177'
   LIMIT 1;

  IF m_executive_order_14177 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14177',
       'President''s Council of Advisors on Science and Technology',
       'President''s Council of Advisors on Science and Technology',
       'Signed 2025-01-23 and published at 90 FR 8643 on 2025-01-31. Reestablished the President''s Council of Advisors on Science and Technology to advise on science, technology, education, and innovation, including artificial intelligence and quantum computing.',
       NULL, TIMESTAMPTZ '2025-01-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14177", "frCitation": "90 FR 8643", "frDocumentNumber": "2025-02121"}'::jsonb)
    RETURNING id INTO m_executive_order_14177;
  END IF;

  IF m_executive_order_14177 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14177 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14177, 'tech_innovation', 85, true, 'yea_supports',
         'Section 1 frames technological dominance in artificial intelligence, quantum computing, and biotechnology as a national priority. Section 2 establishes PCAST, and section 3 assigns it to advise on science, technology, education, and innovation policy.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14177 AND issue_key = 'ai_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14177, 'ai_regulation', 45, false, 'yea_opposes',
         'Section 1 says ideological dogmas have stifled innovation, and the council is established to guide leadership in transformative technologies including artificial intelligence.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14177, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-23T00:00:00Z', u,
       'Signed Executive Order 14177 on 2025-01-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14177 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-31T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14177 document record, 90 FR 8643',
             us,
             'Signed 2025-01-23 and published 2025-01-31 at 90 FR 8643. The register''s disposition record for this document reads: ''See: EO 12968, August 2, 1995; EO 14009, September 29, 2023 Revokes: EO 14007, January 27, 2021 Continued by: EO 14354, September 29, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-31T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 14. Executive Order 14179 - Removing Barriers to American Leadership in Artificial Intelligence
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/31/2025-02172/removing-barriers-to-american-leadership-in-artificial-intelligence';
  us := 'https://www.federalregister.gov/documents/2025/01/31/2025-02172/removing-barriers-to-american-leadership-in-artificial-intelligence';

  SELECT id INTO m_executive_order_14179
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14179'
   LIMIT 1;

  IF m_executive_order_14179 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14179',
       'Removing Barriers to American Leadership in Artificial Intelligence',
       'Removing Barriers to American Leadership in Artificial Intelligence',
       'Signed 2025-01-23 and published at 90 FR 8741 on 2025-01-31. Revoked barriers tied to the prior artificial intelligence order and directed agencies to suspend or rescind actions that obstruct American AI leadership.',
       NULL, TIMESTAMPTZ '2025-01-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14179", "frCitation": "90 FR 8741", "frDocumentNumber": "2025-02172"}'::jsonb)
    RETURNING id INTO m_executive_order_14179;
  END IF;

  IF m_executive_order_14179 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14179 AND issue_key = 'ai_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14179, 'ai_regulation', 90, true, 'yea_opposes',
         'Section 1 revokes certain existing AI policies that act as barriers to innovation. Section 5 directs review of actions taken under Executive Order 14110 and suspension, revision, or rescission of those that obstruct the policy of AI dominance.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14179 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14179, 'tech_innovation', 80, false, 'yea_supports',
         'Section 2 makes it policy to sustain and enhance America''s global AI dominance. Section 4 directs development of an Artificial Intelligence Action Plan.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14179 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14179, 'china_policy', 40, false, 'yea_supports',
         'Section 1 of the related science council order is separate; this order''s section 2 ties AI dominance to economic competitiveness and national security against competing powers. The text itself says global competitors in the purpose of leadership.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14179, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-23T00:00:00Z', u,
       'Signed Executive Order 14179 on 2025-01-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14179 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-31T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14179 document record, 90 FR 8741',
             us,
             'Signed 2025-01-23 and published 2025-01-31 at 90 FR 8741. The register''s disposition record for this document reads: ''See: EO 14365, December 11, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-31T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 15. Executive Order 14180 - Council To Assess the Federal Emergency Management Agency
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/31/2025-02173/council-to-assess-the-federal-emergency-management-agency';
  us := 'https://www.federalregister.gov/documents/2025/01/31/2025-02173/council-to-assess-the-federal-emergency-management-agency';

  SELECT id INTO m_executive_order_14180
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14180'
   LIMIT 1;

  IF m_executive_order_14180 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14180',
       'Council To Assess the Federal Emergency Management Agency',
       'Council To Assess the Federal Emergency Management Agency',
       'Signed 2025-01-24 and published at 90 FR 8743 on 2025-01-31. Established a council to review FEMA''s disaster response and recommend improvements or structural changes for national resilience.',
       NULL, TIMESTAMPTZ '2025-01-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14180", "frCitation": "90 FR 8743", "frDocumentNumber": "2025-02173"}'::jsonb)
    RETURNING id INTO m_executive_order_14180;
  END IF;

  IF m_executive_order_14180 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14180 AND issue_key = 'disaster_resilience') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14180, 'disaster_resilience', 90, true, 'yea_supports',
         'Section 1 says federal responses to Hurricane Helene and other disasters show the need to improve FEMA, and that the agency requires a full-scale review. Section 2 establishes the FEMA Review Council.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14180 AND issue_key = 'states_federal_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14180, 'states_federal_power', 45, false, 'yea_supports',
         'Section 2(b) says non-federal members shall have expertise in disaster relief, emergency preparedness, natural disasters, federal-state relationships, and budget management.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14180, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-24T00:00:00Z', u,
       'Signed Executive Order 14180 on 2025-01-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14180 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-31T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14180 document record, 90 FR 8743',
             us,
             'Signed 2025-01-24 and published 2025-01-31 at 90 FR 8743. The register''s disposition record for this document reads: ''See: EO 14239, March 18, 2025; EO 14397, March 24, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-31T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 16. Executive Order 14181 - Emergency Measures To Provide Water Resources in California and Improve Disaster Response in Certain Areas
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/31/2025-02174/emergency-measures-to-provide-water-resources-in-california-and-improve-disaster-response-in-certain';
  us := 'https://www.federalregister.gov/documents/2025/01/31/2025-02174/emergency-measures-to-provide-water-resources-in-california-and-improve-disaster-response-in-certain';

  SELECT id INTO m_executive_order_14181
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14181'
   LIMIT 1;

  IF m_executive_order_14181 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14181',
       'Emergency Measures To Provide Water Resources in California and Improve Disaster Response in Certain Areas',
       'Emergency Measures To Provide Water Resources in California and Improve Disaster Response in Certain Areas',
       'Signed 2025-01-24 and published at 90 FR 8747 on 2025-01-31. Directed federal agencies to maximize water deliveries and storage in California, including Central Valley Project operations, to support wildfire response.',
       NULL, TIMESTAMPTZ '2025-01-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14181", "frCitation": "90 FR 8747", "frDocumentNumber": "2025-02174"}'::jsonb)
    RETURNING id INTO m_executive_order_14181;
  END IF;

  IF m_executive_order_14181 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14181 AND issue_key = 'water_storage') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14181, 'water_storage', 90, true, 'yea_supports',
         'Section 2 directs actions to override activities that burden water deliveries and directs the Bureau of Reclamation to operate the Central Valley Project to deliver more water, including by increasing storage and conveyance.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14181 AND issue_key = 'water') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14181, 'water', 80, false, 'yea_supports',
         'Section 1 makes it policy to provide Southern California with necessary water resources. Section 2 directs agencies to ensure adequate water resources in Southern California.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14181 AND issue_key = 'disaster_resilience') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14181, 'disaster_resilience', 85, false, 'yea_supports',
         'Section 4 directs housing relief for wildfire survivors, expedited debris removal, and use of preparedness grants. Section 5 directs roadway clearance and housing relief for North Carolina families affected by Hurricane Helene.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14181 AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14181, 'permitting_reform', 60, false, 'yea_supports',
         'Section 2(g) directs officials to identify regulatory hurdles that unduly burden water-supply and storage projects and develop a plan to suspend, revise, or rescind regulations that unduly burden them.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14181 AND issue_key = 'housing_support') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14181, 'housing_support', 55, false, 'yea_supports',
         'Section 4(a) and section 5(b) direct HUD and FEMA to provide integrated federal housing strategies that expedite housing relief for displaced survivors.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14181 AND issue_key = 'infrastructure') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14181, 'infrastructure', 55, false, 'yea_supports',
         'Section 5(a) directs transportation, FEMA, and the Small Business Administration to expedite roadway clearance or rebuilding, including Interstate 40, and repair of roads and bridges.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14181 AND issue_key = 'states_federal_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14181, 'states_federal_power', 50, false, 'yea_opposes',
         'Section 2(c) directs operation of the Central Valley Project to deliver more water notwithstanding any contrary State or local laws.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14181 AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14181, 'energy_production', 40, false, 'yea_supports',
         'Section 2(c) directs the Bureau of Reclamation to operate the Central Valley Project to deliver more water and produce additional hydropower.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14181, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-24T00:00:00Z', u,
       'Signed Executive Order 14181 on 2025-01-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14181 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-31T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14181 document record, 90 FR 8747',
             us,
             'Signed 2025-01-24 and published 2025-01-31 at 90 FR 8747. The register''s disposition record for this document reads: ''See: EO 14377, January 23, 2026; EO 14378, January 23, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-31T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 17. Executive Order 14183 - Prioritizing Military Excellence and Readiness
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/03/2025-02178/prioritizing-military-excellence-and-readiness';
  us := 'https://www.federalregister.gov/documents/2025/02/03/2025-02178/prioritizing-military-excellence-and-readiness';

  SELECT id INTO m_executive_order_14183
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14183'
   LIMIT 1;

  IF m_executive_order_14183 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14183',
       'Prioritizing Military Excellence and Readiness',
       'Prioritizing Military Excellence and Readiness',
       'Signed 2025-01-27 and published at 90 FR 8757 on 2025-02-03. Directed updated military medical standards so that service is limited for people with gender dysphoria, and ended pronoun practices that do not reflect sex.',
       NULL, TIMESTAMPTZ '2025-01-27T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14183", "frCitation": "90 FR 8757", "frDocumentNumber": "2025-02178"}'::jsonb)
    RETURNING id INTO m_executive_order_14183;
  END IF;

  IF m_executive_order_14183 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14183 AND issue_key = 'lgbtq_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14183, 'lgbtq_rights', 90, true, 'yea_opposes',
         'Section 2 says the readiness policy conflicts with medical constraints on individuals with gender dysphoria and with pronoun usage that does not reflect sex. Section 4 directs updates to Defense Department medical standards and an end to identification-based pronoun usage.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14183 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14183, 'strong_defense', 80, false, 'yea_supports',
         'Section 1 says military excellence cannot be diluted, and section 2 sets policy for troop readiness, lethality, cohesion, and integrity.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14183, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-27T00:00:00Z', u,
       'Signed Executive Order 14183 on 2025-01-27. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14183 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14183 document record, 90 FR 8757',
             us,
             'Signed 2025-01-27 and published 2025-02-03 at 90 FR 8757. The register''s disposition record for this document reads: ''See: EO 14148, January 20, 2025; EO 14168, January 20, 2025 Revokes: EO 14004, January 25, 2021''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 18. Executive Order 14185 - Restoring America's Fighting Force
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/03/2025-02181/restoring-americas-fighting-force';
  us := 'https://www.federalregister.gov/documents/2025/02/03/2025-02181/restoring-americas-fighting-force';

  SELECT id INTO m_executive_order_14185
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14185'
   LIMIT 1;

  IF m_executive_order_14185 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14185',
       'Restoring America''s Fighting Force',
       'Restoring America''s Fighting Force',
       'Signed 2025-01-27 and published at 90 FR 8763 on 2025-02-03. Abolished diversity, equity, and inclusion offices in the Defense Department and the Coast Guard and barred race or sex preferences in the armed forces.',
       NULL, TIMESTAMPTZ '2025-01-27T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14185", "frCitation": "90 FR 8763", "frDocumentNumber": "2025-02181"}'::jsonb)
    RETURNING id INTO m_executive_order_14185;
  END IF;

  IF m_executive_order_14185 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14185 AND issue_key = 'end_dei') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14185, 'end_dei', 95, true, 'yea_supports',
         'Section 2 sets a policy that the armed forces operate free from preference based on race or sex. Section 4 directs abolition of every DEI office within the Department of Defense and the Coast Guard.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14185 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14185, 'strong_defense', 70, false, 'yea_supports',
         'Section 1 says DEI programs undermine leadership, merit, and unit cohesion, thereby eroding lethality and force readiness.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14185 AND issue_key = 'lgbtq_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14185, 'lgbtq_rights', 60, false, 'yea_opposes',
         'Section 4 includes programs that promote gender ideology among vestiges to abolish, and section 6 prohibits promoting gender ideology in defense institutions.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14185, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-27T00:00:00Z', u,
       'Signed Executive Order 14185 on 2025-01-27. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14185 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14185 document record, 90 FR 8763',
             us,
             'Signed 2025-01-27 and published 2025-02-03 at 90 FR 8763. The register''s disposition record for this document reads: ''See: EO 13950, September 22, 2020; EO 14168, January 20, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 19. Executive Order 14188 - Additional Measures To Combat Anti-Semitism
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/03/2025-02230/additional-measures-to-combat-anti-semitism';
  us := 'https://www.federalregister.gov/documents/2025/02/03/2025-02230/additional-measures-to-combat-anti-semitism';

  SELECT id INTO m_executive_order_14188
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14188'
   LIMIT 1;

  IF m_executive_order_14188 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14188',
       'Additional Measures To Combat Anti-Semitism',
       'Additional Measures To Combat Anti-Semitism',
       'Signed 2025-01-29 and published at 90 FR 8847 on 2025-02-03. Reaffirmed the earlier antisemitism order and directed agencies to identify tools to combat antisemitism after the October 7 attacks on Israel.',
       NULL, TIMESTAMPTZ '2025-01-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14188", "frCitation": "90 FR 8847", "frDocumentNumber": "2025-02230"}'::jsonb)
    RETURNING id INTO m_executive_order_14188;
  END IF;

  IF m_executive_order_14188 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14188 AND issue_key = 'israel_support') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14188, 'israel_support', 80, true, 'yea_supports',
         'Section 1 reaffirms Executive Order 13899 and directs additional measures after the Hamas attacks of October 7, 2023, against Israel. Section 3 directs agency reports on authorities to curb antisemitism.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14188 AND issue_key = 'school_safety') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14188, 'school_safety', 55, false, 'yea_supports',
         'Section 1 describes denial of access, intimidation, harassment, and assault faced by Jewish students. Section 3 directs reports on complaints against institutions of higher education and Title VI complaints, including in K-12 education.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14188 AND issue_key = 'deportations') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14188, 'deportations', 50, false, 'yea_supports',
         'Section 3(e) directs recommendations for monitoring and reporting activities by alien students and staff relevant to inadmissibility grounds, and for ensuring such reports lead, as appropriate, to investigations and removal.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14188, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-29T00:00:00Z', u,
       'Signed Executive Order 14188 on 2025-01-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14188 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14188 document record, 90 FR 8847',
             us,
             'Signed 2025-01-29 and published 2025-02-03 at 90 FR 8847. The register''s disposition record for this document reads: ''See: EO 13899, December 11, 2019''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 20. Executive Order 14189 - Celebrating America's 250th Birthday
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/03/2025-02231/celebrating-americas-250th-birthday';
  us := 'https://www.federalregister.gov/documents/2025/02/03/2025-02231/celebrating-americas-250th-birthday';

  SELECT id INTO m_executive_order_14189
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14189'
   LIMIT 1;

  IF m_executive_order_14189 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14189',
       'Celebrating America''s 250th Birthday',
       'Celebrating America''s 250th Birthday',
       'Signed 2025-01-29 and published at 90 FR 8849 on 2025-02-03. Established a White House task force to plan the 250th anniversary celebration and reinstated orders on monuments and the National Garden of American Heroes.',
       NULL, TIMESTAMPTZ '2025-01-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14189", "frCitation": "90 FR 8849", "frDocumentNumber": "2025-02231"}'::jsonb)
    RETURNING id INTO m_executive_order_14189;
  END IF;

  IF m_executive_order_14189 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14189 AND issue_key = 'civics_education') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14189, 'civics_education', 75, true, 'yea_supports',
         'Section 2 establishes Task Force 250 to plan the celebration of the 250th anniversary of American Independence. Section 3 reinstates orders on monuments and the National Garden of American Heroes.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14189 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14189, 'tough_on_crime', 55, false, 'yea_supports',
         'Section 4 reinstates Executive Order 13933, Protecting American Monuments, Memorials, and Statues and Combatting Recent Criminal Violence, citing vandalism and assaults on federal officers.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14189, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-29T00:00:00Z', u,
       'Signed Executive Order 14189 on 2025-01-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14189 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14189 document record, 90 FR 8849',
             us,
             'Signed 2025-01-29 and published 2025-02-03 at 90 FR 8849. The register''s disposition record for this document reads: ''See: EO 14029, May 14, 2021; EO 14252, March 27, 2025 Reinstates: EO 13933, June 26, 2020; EO 13934, July 3, 2020; EO 13978, January 18, 2021''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 21. Executive Order 14196 - A Plan for Establishing a United States Sovereign Wealth Fund
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/10/2025-02477/a-plan-for-establishing-a-united-states-sovereign-wealth-fund';
  us := 'https://www.federalregister.gov/documents/2025/02/10/2025-02477/a-plan-for-establishing-a-united-states-sovereign-wealth-fund';

  SELECT id INTO m_executive_order_14196
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14196'
   LIMIT 1;

  IF m_executive_order_14196 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14196',
       'A Plan for Establishing a United States Sovereign Wealth Fund',
       'A Plan for Establishing a United States Sovereign Wealth Fund',
       'Signed 2025-02-03 and published at 90 FR 9181 on 2025-02-10. Directed a plan for a United States sovereign wealth fund to promote fiscal sustainability and economic security for future generations.',
       NULL, TIMESTAMPTZ '2025-02-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14196", "frCitation": "90 FR 9181", "frDocumentNumber": "2025-02477"}'::jsonb)
    RETURNING id INTO m_executive_order_14196;
  END IF;

  IF m_executive_order_14196 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14196 AND issue_key = 'national_debt') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14196, 'national_debt', 70, true, 'yea_supports',
         'Section 1 says a sovereign wealth fund would promote fiscal sustainability, lessen the burden of taxes, and establish economic security for future generations. Section 2 directs Treasury and Commerce to develop the plan.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14196 AND issue_key = 'lower_taxes') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14196, 'lower_taxes', 50, false, 'yea_supports',
         'Section 1 says it is in the interest of the American people to establish a sovereign wealth fund to lessen the burden of taxes on American families and small businesses.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14196 AND issue_key = 'econ_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14196, 'econ_growth', 45, false, 'yea_supports',
         'Section 1 ties the fund to stewardship of national wealth and promotion of United States economic and strategic leadership internationally.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14196, 'trump', 'issued', true, TIMESTAMPTZ '2025-02-03T00:00:00Z', u,
       'Signed Executive Order 14196 on 2025-02-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14196 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-10T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14196 document record, 90 FR 9181',
             us,
             'Signed 2025-02-03 and published 2025-02-10 at 90 FR 9181. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-10T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 22. Executive Order 14197 - Progress on the Situation at Our Northern Border
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/10/2025-02478/progress-on-the-situation-at-our-northern-border';
  us := 'https://www.federalregister.gov/documents/2025/02/10/2025-02478/progress-on-the-situation-at-our-northern-border';

  SELECT id INTO m_executive_order_14197
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14197'
   LIMIT 1;

  IF m_executive_order_14197 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14197',
       'Progress on the Situation at Our Northern Border',
       'Progress on the Situation at Our Northern Border',
       'Signed 2025-02-03 and published at 90 FR 9183 on 2025-02-10. Paused additional duties on Canadian products until March 4, 2025, while assessing Canada''s steps on migration and illicit drugs.',
       NULL, TIMESTAMPTZ '2025-02-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14197", "frCitation": "90 FR 9183", "frDocumentNumber": "2025-02478"}'::jsonb)
    RETURNING id INTO m_executive_order_14197;
  END IF;

  IF m_executive_order_14197 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14197 AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14197, 'tariffs_authority', 70, true, 'yea_supports',
         'Section 3 pauses the additional 25 percent duties, and 10 percent duties on energy products, so they would not take effect until March 4, 2025, and amends the February 1 order to that date.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14197 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14197, 'border_security', 65, false, 'yea_supports',
         'Section 2 says Canada took immediate steps on illegal migration and illicit drugs, and section 3 says tariffs could be implemented immediately if those crises worsen.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14197 AND issue_key = 'immig_fentanyl') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14197, 'immig_fentanyl', 60, false, 'yea_supports',
         'Section 1 describes the threat as failure to intercept drug trafficking organizations and illicit drugs, and section 3 keeps assessment of the illicit drug crisis during the pause.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14197 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14197, 'econ_trade', 50, false, 'yea_supports',
         'Section 3 pauses the additional ad valorem duties on articles that are products of Canada until March 4, 2025.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14197, 'trump', 'issued', true, TIMESTAMPTZ '2025-02-03T00:00:00Z', u,
       'Signed Executive Order 14197 on 2025-02-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14197 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-10T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14197 document record, 90 FR 9183',
             us,
             'Signed 2025-02-03 and published 2025-02-10 at 90 FR 9183. The register''s disposition record for this document reads: ''See: EO 14193, February 1, 2025; EO 14227, March 2, 2025; EO 14257, April 2, 2025; EO 14289, April 29, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-10T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 23. Executive Order 14198 - Progress on the Situation at Our Southern Border
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/10/2025-02479/progress-on-the-situation-at-our-southern-border';
  us := 'https://www.federalregister.gov/documents/2025/02/10/2025-02479/progress-on-the-situation-at-our-southern-border';

  SELECT id INTO m_executive_order_14198
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14198'
   LIMIT 1;

  IF m_executive_order_14198 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14198',
       'Progress on the Situation at Our Southern Border',
       'Progress on the Situation at Our Southern Border',
       'Signed 2025-02-03 and published at 90 FR 9185 on 2025-02-10. Paused the additional 25 percent duty on Mexican products until March 4, 2025, while assessing Mexico''s steps on migration and illicit drugs.',
       NULL, TIMESTAMPTZ '2025-02-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14198", "frCitation": "90 FR 9185", "frDocumentNumber": "2025-02479"}'::jsonb)
    RETURNING id INTO m_executive_order_14198;
  END IF;

  IF m_executive_order_14198 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14198 AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14198, 'tariffs_authority', 70, true, 'yea_supports',
         'Section 3 pauses the additional 25 percent ad valorem duty so it would not take effect until March 4, 2025, and amends the February 1 southern border order.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14198 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14198, 'border_security', 70, false, 'yea_supports',
         'Section 2 notes Mexico''s steps on illegal migration and illicit drugs, and section 3 says the tariffs could be implemented immediately if those crises worsen.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14198 AND issue_key = 'immig_fentanyl') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14198, 'immig_fentanyl', 65, false, 'yea_supports',
         'Section 1 describes the threat as failure to intercept Mexican drug trafficking organizations and illicit drugs.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14198 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14198, 'econ_trade', 50, false, 'yea_supports',
         'Section 3 pauses the additional 25 percent duty on products of Mexico until March 4, 2025.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14198, 'trump', 'issued', true, TIMESTAMPTZ '2025-02-03T00:00:00Z', u,
       'Signed Executive Order 14198 on 2025-02-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14198 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-10T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14198 document record, 90 FR 9185',
             us,
             'Signed 2025-02-03 and published 2025-02-10 at 90 FR 9185. The register''s disposition record for this document reads: ''See: EO 14194, February 1, 2025; EO 14227, March 2, 2025; EO 14257, April 2, 2025; EO 14289, April 29, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-10T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 24. Executive Order 14199 - Withdrawing the United States From and Ending Funding to Certain United Nations Organizations and Reviewing United States Support to All International Organizations
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/10/2025-02504/withdrawing-the-united-states-from-and-ending-funding-to-certain-united-nations-organizations-and';
  us := 'https://www.federalregister.gov/documents/2025/02/10/2025-02504/withdrawing-the-united-states-from-and-ending-funding-to-certain-united-nations-organizations-and';

  SELECT id INTO m_executive_order_14199
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14199'
   LIMIT 1;

  IF m_executive_order_14199 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14199',
       'Withdrawing the United States From and Ending Funding to Certain United Nations Organizations and Reviewing United States Support to All International Organizations',
       'Withdrawing the United States From and Ending Funding to Certain United Nations Organizations and Reviewing United States Support to All International Organizations',
       'Signed 2025-02-04 and published at 90 FR 9275 on 2025-02-10. Ended United States participation in the UN Human Rights Council, stopped funding for UNRWA, reviewed UNESCO membership, and ordered a review of other international organizations.',
       NULL, TIMESTAMPTZ '2025-02-04T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14199", "frCitation": "90 FR 9275", "frDocumentNumber": "2025-02504"}'::jsonb)
    RETURNING id INTO m_executive_order_14199;
  END IF;

  IF m_executive_order_14199 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14199 AND issue_key = 'america_first_fp') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14199, 'america_first_fp', 90, true, 'yea_supports',
         'Section 2 says the United States will not participate in the UNHRC and will review UNESCO membership. Section 3 bars funds for UNRWA and directs a review of international organizations, conventions, and treaties.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14199 AND issue_key = 'israel_support') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14199, 'israel_support', 70, false, 'yea_supports',
         'Section 1 says UNRWA employees were involved in the October 7, 2023 Hamas attack on Israel and that UNESCO demonstrated anti-Israel sentiment.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14199 AND issue_key = 'usaid_foreign_aid') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14199, 'usaid_foreign_aid', 45, false, 'yea_supports',
         'Section 3 directs agencies not to fund UNRWA and to withhold the United States share of UN regular budget funding for the UNHRC, and orders review of support to international organizations.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14199, 'trump', 'issued', true, TIMESTAMPTZ '2025-02-04T00:00:00Z', u,
       'Signed Executive Order 14199 on 2025-02-04. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14199 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-10T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14199 document record, 90 FR 9275',
             us,
             'Signed 2025-02-04 and published 2025-02-10 at 90 FR 9275. The register''s disposition record for this document reads: ''See: Memo. of January 7, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-10T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 25. Executive Order 14200 - Amendment to Duties Addressing the Synthetic Opioid Supply Chain in the People's Republic of China
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/11/2025-02512/amendment-to-duties-addressing-the-synthetic-opioid-supply-chain-in-the-peoples-republic-of-china';
  us := 'https://www.federalregister.gov/documents/2025/02/11/2025-02512/amendment-to-duties-addressing-the-synthetic-opioid-supply-chain-in-the-peoples-republic-of-china';

  SELECT id INTO m_executive_order_14200
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14200'
   LIMIT 1;

  IF m_executive_order_14200 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14200',
       'Amendment to Duties Addressing the Synthetic Opioid Supply Chain in the People''s Republic of China',
       'Amendment to Duties Addressing the Synthetic Opioid Supply Chain in the People''s Republic of China',
       'Signed 2025-02-05 and published at 90 FR 9277 on 2025-02-11. Amended the China synthetic-opioid duty order so duty-free de minimis treatment would end once systems could collect the tariff revenue.',
       NULL, TIMESTAMPTZ '2025-02-05T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14200", "frCitation": "90 FR 9277", "frDocumentNumber": "2025-02512"}'::jsonb)
    RETURNING id INTO m_executive_order_14200;
  END IF;

  IF m_executive_order_14200 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14200 AND issue_key = 'tariffs_china') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14200, 'tariffs_china', 85, true, 'yea_supports',
         'Section 1 replaces subsection (g) so duty-free de minimis treatment remains available until the Secretary of Commerce notifies the President that adequate systems are in place to collect the tariff revenue.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14200 AND issue_key = 'immig_fentanyl') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14200, 'immig_fentanyl', 75, false, 'yea_supports',
         'The order amends duties addressing the synthetic opioid supply chain in the People''s Republic of China and sets when de minimis treatment ceases for covered articles.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14200 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14200, 'china_policy', 60, false, 'yea_supports',
         'Section 1 amends the February 1, 2025 order imposing duties to address the synthetic opioid supply chain in the People''s Republic of China.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14200, 'trump', 'issued', true, TIMESTAMPTZ '2025-02-05T00:00:00Z', u,
       'Signed Executive Order 14200 on 2025-02-05. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14200 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-11T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14200 document record, 90 FR 9277',
             us,
             'Signed 2025-02-05 and published 2025-02-11 at 90 FR 9277. The register''s disposition record for this document reads: ''See: EO 14195, February 1, 2025; EO 14228, March 3, 2025; EO 14256, April 2, 2025; EO 14324, July 30, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-11T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 26. Executive Order 14202 - Eradicating Anti-Christian Bias
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/12/2025-02611/eradicating-anti-christian-bias';
  us := 'https://www.federalregister.gov/documents/2025/02/12/2025-02611/eradicating-anti-christian-bias';

  SELECT id INTO m_executive_order_14202
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14202'
   LIMIT 1;

  IF m_executive_order_14202 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14202',
       'Eradicating Anti-Christian Bias',
       'Eradicating Anti-Christian Bias',
       'Signed 2025-02-06 and published at 90 FR 9365 on 2025-02-12. Established a Justice Department task force to identify and end unlawful anti-Christian policies and protect religious liberty.',
       NULL, TIMESTAMPTZ '2025-02-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14202", "frCitation": "90 FR 9365", "frDocumentNumber": "2025-02611"}'::jsonb)
    RETURNING id INTO m_executive_order_14202;
  END IF;

  IF m_executive_order_14202 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14202 AND issue_key = 'religious_liberty') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14202, 'religious_liberty', 95, true, 'yea_supports',
         'Section 1 makes it policy to protect religious freedoms and end anti-Christian weaponization of government. Section 2 establishes the Task Force to Eradicate Anti-Christian Bias.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14202 AND issue_key = 'pro_life') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14202, 'pro_life', 55, false, 'yea_supports',
         'Section 1 describes federal charges against peaceful pro-life Christians for praying and demonstrating outside abortion facilities, and notes pardons issued on January 23, 2025.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14202, 'trump', 'issued', true, TIMESTAMPTZ '2025-02-06T00:00:00Z', u,
       'Signed Executive Order 14202 on 2025-02-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14202 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-12T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14202 document record, 90 FR 9365',
             us,
             'Signed 2025-02-06 and published 2025-02-12 at 90 FR 9365. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-12T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 27. Executive Order 14203 - Imposing Sanctions on the International Criminal Court
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/12/2025-02612/imposing-sanctions-on-the-international-criminal-court';
  us := 'https://www.federalregister.gov/documents/2025/02/12/2025-02612/imposing-sanctions-on-the-international-criminal-court';

  SELECT id INTO m_executive_order_14203
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14203'
   LIMIT 1;

  IF m_executive_order_14203 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14203',
       'Imposing Sanctions on the International Criminal Court',
       'Imposing Sanctions on the International Criminal Court',
       'Signed 2025-02-06 and published at 90 FR 9369 on 2025-02-12. Declared a national emergency and imposed sanctions on the International Criminal Court over actions targeting the United States and Israel, including warrants against Israeli officials.',
       NULL, TIMESTAMPTZ '2025-02-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14203", "frCitation": "90 FR 9369", "frDocumentNumber": "2025-02612"}'::jsonb)
    RETURNING id INTO m_executive_order_14203;
  END IF;

  IF m_executive_order_14203 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14203 AND issue_key = 'israel_support') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14203, 'israel_support', 85, true, 'yea_supports',
         'The preamble says the ICC issued arrest warrants targeting Israeli Prime Minister Benjamin Netanyahu and former Defense Minister Yoav Gallant. Section 1 blocks property of listed persons and others engaged in ICC efforts against protected persons.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14203 AND issue_key = 'america_first_fp') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14203, 'america_first_fp', 70, false, 'yea_supports',
         'Section 1 blocks property of persons engaged in ICC efforts to investigate or prosecute protected persons without consent. Section 4 suspends entry of covered aliens and immediate family members.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14203 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14203, 'strong_defense', 55, false, 'yea_supports',
         'The preamble says ICC actions endanger current and former United States personnel, including active service members, and cites the American Servicemembers'' Protection Act.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14203, 'trump', 'issued', true, TIMESTAMPTZ '2025-02-06T00:00:00Z', u,
       'Signed Executive Order 14203 on 2025-02-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14203 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-12T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14203 document record, 90 FR 9369',
             us,
             'Signed 2025-02-06 and published 2025-02-12 at 90 FR 9369. The register''s disposition record for this document reads: ''See: Proc. 8693, July 24, 2011; Notice of January 20, 2026 (91 FR 3311)''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-12T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 28. Executive Order 14204 - Addressing Egregious Actions of the Republic of South Africa
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/12/2025-02630/addressing-egregious-actions-of-the-republic-of-south-africa';
  us := 'https://www.federalregister.gov/documents/2025/02/12/2025-02630/addressing-egregious-actions-of-the-republic-of-south-africa';

  SELECT id INTO m_executive_order_14204
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14204'
   LIMIT 1;

  IF m_executive_order_14204 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14204',
       'Addressing Egregious Actions of the Republic of South Africa',
       'Addressing Egregious Actions of the Republic of South Africa',
       'Signed 2025-02-07 and published at 90 FR 9497 on 2025-02-12. Directed agencies, including USAID, to halt foreign aid or assistance to South Africa to the maximum extent allowed by law.',
       NULL, TIMESTAMPTZ '2025-02-07T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14204", "frCitation": "90 FR 9497", "frDocumentNumber": "2025-02630"}'::jsonb)
    RETURNING id INTO m_executive_order_14204;
  END IF;

  IF m_executive_order_14204 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14204 AND issue_key = 'usaid_foreign_aid') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14204, 'usaid_foreign_aid', 80, true, 'yea_supports',
         'Section 2 says the United States shall not provide aid or assistance to South Africa. Section 3 directs agencies, including USAID, to halt foreign aid or assistance delivered to South Africa.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14204 AND issue_key = 'america_first_fp') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14204, 'america_first_fp', 70, false, 'yea_supports',
         'Section 2 sets the policy of ending aid and promoting resettlement of Afrikaner refugees. Section 4 directs steps to prioritize admission and resettlement through the refugee admissions program.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14204 AND issue_key = 'immig_legal') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14204, 'immig_legal', 45, false, 'yea_supports',
         'Section 4 directs the Secretary of State and the Secretary of Homeland Security to prioritize humanitarian relief, including admission and resettlement through the United States Refugee Admissions Program, for Afrikaners in South Africa.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14204 AND issue_key = 'israel_support') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14204, 'israel_support', 40, false, 'yea_supports',
         'Section 1 says South Africa accused Israel, not Hamas, of genocide in the International Court of Justice.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14204 AND issue_key = 'iran_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14204, 'iran_policy', 40, false, 'yea_supports',
         'Section 1 says South Africa has been reinvigorating its relations with Iran to develop commercial, military, and nuclear arrangements.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14204, 'trump', 'issued', true, TIMESTAMPTZ '2025-02-07T00:00:00Z', u,
       'Signed Executive Order 14204 on 2025-02-07. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14204 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-12T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14204 document record, 90 FR 9497',
             us,
             'Signed 2025-02-07 and published 2025-02-12 at 90 FR 9497. The register''s disposition record for this document reads: ''See: Presidential Determination 2025-13, September 30, 2025; Presidential Determination 2026-14, May 21, 2026; Presidential Determination 2026-24, September 25, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-12T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 29. Executive Order 14205 - Establishment of the White House Faith Office
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/12/2025-02635/establishment-of-the-white-house-faith-office';
  us := 'https://www.federalregister.gov/documents/2025/02/12/2025-02635/establishment-of-the-white-house-faith-office';

  SELECT id INTO m_executive_order_14205
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14205'
   LIMIT 1;

  IF m_executive_order_14205 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14205',
       'Establishment of the White House Faith Office',
       'Establishment of the White House Faith Office',
       'Signed 2025-02-07 and published at 90 FR 9499 on 2025-02-12. Established the White House Faith Office to help faith-based organizations serve communities and to identify burdens on the free exercise of religion.',
       NULL, TIMESTAMPTZ '2025-02-07T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14205", "frCitation": "90 FR 9499", "frDocumentNumber": "2025-02635"}'::jsonb)
    RETURNING id INTO m_executive_order_14205;
  END IF;

  IF m_executive_order_14205 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14205 AND issue_key = 'religious_liberty') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14205, 'religious_liberty', 95, true, 'yea_supports',
         'Section 1 says the executive branch will honor religious liberty and end religious discrimination by the federal government. Section 3 establishes the White House Faith Office, and section 4 directs it to identify burdens on free exercise.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14205 AND issue_key = 'family_support') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14205, 'family_support', 50, false, 'yea_supports',
         'The order''s opening purpose includes strengthening American families, and section 4 lists strengthening marriage and family and promoting foster care and adoption among areas for consultation.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14205, 'trump', 'issued', true, TIMESTAMPTZ '2025-02-07T00:00:00Z', u,
       'Signed Executive Order 14205 on 2025-02-07. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14205 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-12T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14205 document record, 90 FR 9499',
             us,
             'Signed 2025-02-07 and published 2025-02-12 at 90 FR 9499. The register''s disposition record for this document reads: ''See: EO 13198, January 29, 2001; EO 13280, December 12, 2002; EO 13342, June 1, 2004; EO 13397, March 7, 2006; EO 13559, November 17, 2010 Amends: EO 13279, December 12, 2002; EO 13280, December 12, 2002; EO 13342, June 1, 2004; EO 13397, March 7, 2006''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-12T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 30. Executive Order 14207 - Eliminating the Federal Executive Institute
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/14/2025-02734/eliminating-the-federal-executive-institute';
  us := 'https://www.federalregister.gov/documents/2025/02/14/2025-02734/eliminating-the-federal-executive-institute';

  SELECT id INTO m_executive_order_14207
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14207'
   LIMIT 1;

  IF m_executive_order_14207 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14207',
       'Eliminating the Federal Executive Institute',
       'Eliminating the Federal Executive Institute',
       'Signed 2025-02-10 and published at 90 FR 9583 on 2025-02-14. Directed the Office of Personnel Management to eliminate the Federal Executive Institute and revoked documents that required it.',
       NULL, TIMESTAMPTZ '2025-02-10T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14207", "frCitation": "90 FR 9583", "frDocumentNumber": "2025-02734"}'::jsonb)
    RETURNING id INTO m_executive_order_14207;
  END IF;

  IF m_executive_order_14207 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14207 AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14207, 'gov_waste', 80, true, 'yea_supports',
         'Section 1 says the Federal Executive Institute should be eliminated to refocus government on serving taxpayers. Section 2 directs OPM to eliminate it and revokes the memorandum and order provisions that required it.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14207 AND issue_key = 'cut_spending') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14207, 'cut_spending', 60, false, 'yea_supports',
         'Section 1 says it is policy to treat taxpayer dollars responsibly and eliminate programs that do not directly benefit the American people, and section 2 eliminates the institute.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14207 AND issue_key = 'federal_workforce_cuts') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14207, 'federal_workforce_cuts', 45, false, 'yea_supports',
         'Section 2 directs elimination of the Federal Executive Institute, a program designed to provide leadership training to federal executives.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14207, 'trump', 'issued', true, TIMESTAMPTZ '2025-02-10T00:00:00Z', u,
       'Signed Executive Order 14207 on 2025-02-10. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14207 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14207 document record, 90 FR 9583',
             us,
             'Signed 2025-02-10 and published 2025-02-14 at 90 FR 9583. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 31. Executive Order 14208 - Ending Procurement and Forced Use of Paper Straws
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/14/2025-02735/ending-procurement-and-forced-use-of-paper-straws';
  us := 'https://www.federalregister.gov/documents/2025/02/14/2025-02735/ending-procurement-and-forced-use-of-paper-straws';

  SELECT id INTO m_executive_order_14208
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14208'
   LIMIT 1;

  IF m_executive_order_14208 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14208',
       'Ending Procurement and Forced Use of Paper Straws',
       'Ending Procurement and Forced Use of Paper Straws',
       'Signed 2025-02-10 and published at 90 FR 9585 on 2025-02-14. Directed agencies to stop procuring paper straws and to end policies that disfavor plastic straws.',
       NULL, TIMESTAMPTZ '2025-02-10T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14208", "frCitation": "90 FR 9585", "frDocumentNumber": "2025-02735"}'::jsonb)
    RETURNING id INTO m_executive_order_14208;
  END IF;

  IF m_executive_order_14208 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14208 AND issue_key = 'climate_action') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14208, 'climate_action', 70, true, 'yea_opposes',
         'Section 1 makes it policy to end the use of paper straws. Section 2 directs agencies to eliminate procurement of paper straws and policies designed to disfavor plastic straws.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14208 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14208, 'gov_regulation', 55, false, 'yea_supports',
         'Section 2(c) directs a National Strategy to End the Use of Paper Straws covering elimination of policies that disfavor plastic straws and contract terms with jurisdictions that ban them.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14208, 'trump', 'issued', true, TIMESTAMPTZ '2025-02-10T00:00:00Z', u,
       'Signed Executive Order 14208 on 2025-02-10. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14208 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14208 document record, 90 FR 9585',
             us,
             'Signed 2025-02-10 and published 2025-02-14 at 90 FR 9585. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 32. Executive Order 14209 - Pausing Foreign Corrupt Practices Act Enforcement To Further American Economic and National Security
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/14/2025-02736/pausing-foreign-corrupt-practices-act-enforcement-to-further-american-economic-and-national-security';
  us := 'https://www.federalregister.gov/documents/2025/02/14/2025-02736/pausing-foreign-corrupt-practices-act-enforcement-to-further-american-economic-and-national-security';

  SELECT id INTO m_executive_order_14209
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14209'
   LIMIT 1;

  IF m_executive_order_14209 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14209',
       'Pausing Foreign Corrupt Practices Act Enforcement To Further American Economic and National Security',
       'Pausing Foreign Corrupt Practices Act Enforcement To Further American Economic and National Security',
       'Signed 2025-02-10 and published at 90 FR 9587 on 2025-02-14. Paused new Foreign Corrupt Practices Act investigations and directed revised enforcement guidelines to reduce barriers to American commerce abroad.',
       NULL, TIMESTAMPTZ '2025-02-10T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14209", "frCitation": "90 FR 9587", "frDocumentNumber": "2025-02736"}'::jsonb)
    RETURNING id INTO m_executive_order_14209;
  END IF;

  IF m_executive_order_14209 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14209 AND issue_key = 'econ_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14209, 'econ_growth', 75, true, 'yea_supports',
         'Section 2 directs the Attorney General to cease initiation of new FCPA investigations or enforcement actions during a review period and to issue updated guidelines.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14209 AND issue_key = 'america_first_fp') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14209, 'america_first_fp', 55, false, 'yea_supports',
         'Section 1 says overexpansive FCPA enforcement harms American economic competitiveness and national security, and directs enforcement discretion to preserve foreign affairs authority.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14209 AND issue_key = 'econ_corp_account') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14209, 'econ_corp_account', 50, false, 'yea_opposes',
         'Section 2(a) directs the Attorney General to cease initiation of new FCPA investigations or enforcement actions, unless an exception is made, and to review existing matters.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14209, 'trump', 'issued', true, TIMESTAMPTZ '2025-02-10T00:00:00Z', u,
       'Signed Executive Order 14209 on 2025-02-10. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14209 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14209 document record, 90 FR 9587',
             us,
             'Signed 2025-02-10 and published 2025-02-14 at 90 FR 9587. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 33. Executive Order 14211 - One Voice for America's Foreign Relations
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/18/2025-02841/one-voice-for-americas-foreign-relations';
  us := 'https://www.federalregister.gov/documents/2025/02/18/2025-02841/one-voice-for-americas-foreign-relations';

  SELECT id INTO m_executive_order_14211
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14211'
   LIMIT 1;

  IF m_executive_order_14211 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14211',
       'One Voice for America''s Foreign Relations',
       'One Voice for America''s Foreign Relations',
       'Signed 2025-02-12 and published at 90 FR 9831 on 2025-02-18. Directed Foreign Service personnel reforms so employees who do not faithfully implement the President''s foreign policy can face discipline, including separation.',
       NULL, TIMESTAMPTZ '2025-02-12T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14211", "frCitation": "90 FR 9831", "frDocumentNumber": "2025-02841"}'::jsonb)
    RETURNING id INTO m_executive_order_14211;
  END IF;

  IF m_executive_order_14211 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14211 AND issue_key = 'civil_service_control') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14211, 'civil_service_control', 80, true, 'yea_supports',
         'Section 2 says failure to faithfully implement the President''s policy is grounds for professional discipline, including separation. Section 5 directs reforms in recruiting, evaluation, and retention.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14211 AND issue_key = 'america_first_fp') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14211, 'america_first_fp', 60, false, 'yea_supports',
         'Section 5 directs the Secretary to reform the Foreign Service and the administration of foreign relations to ensure faithful implementation of the President''s foreign policy agenda.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14211, 'trump', 'issued', true, TIMESTAMPTZ '2025-02-12T00:00:00Z', u,
       'Signed Executive Order 14211 on 2025-02-12. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14211 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-18T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14211 document record, 90 FR 9831',
             us,
             'Signed 2025-02-12 and published 2025-02-18 at 90 FR 9831. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-18T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 34. Executive Order 14213 - Establishing the National Energy Dominance Council
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/20/2025-02928/establishing-the-national-energy-dominance-council';
  us := 'https://www.federalregister.gov/documents/2025/02/20/2025-02928/establishing-the-national-energy-dominance-council';

  SELECT id INTO m_executive_order_14213
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14213'
   LIMIT 1;

  IF m_executive_order_14213 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14213',
       'Establishing the National Energy Dominance Council',
       'Establishing the National Energy Dominance Council',
       'Signed 2025-02-14 and published at 90 FR 9945 on 2025-02-20. Established the National Energy Dominance Council to advise on producing more domestic energy, including oil, gas, coal, nuclear, and critical minerals.',
       NULL, TIMESTAMPTZ '2025-02-14T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14213", "frCitation": "90 FR 9945", "frDocumentNumber": "2025-02928"}'::jsonb)
    RETURNING id INTO m_executive_order_14213;
  END IF;

  IF m_executive_order_14213 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14213 AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14213, 'energy_production', 95, true, 'yea_supports',
         'Section 1 makes it policy to make America energy dominant. Section 2 establishes the council, and section 4 directs advice on increasing energy production, pipelines, and power plants.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14213 AND issue_key = 'nuclear_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14213, 'nuclear_power', 70, false, 'yea_supports',
         'Section 4(d)(ii) includes bringing Small Modular Nuclear Reactors online among actions agencies can take to increase energy production.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14213 AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14213, 'permitting_reform', 65, false, 'yea_supports',
         'Section 4(b)(ii) directs advice on improving processes for permitting, production, generation, distribution, and transportation of American energy.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14213 AND issue_key = 'national_debt') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14213, 'national_debt', 40, false, 'yea_supports',
         'Section 1 says using national energy assets will grow the economy, thereby enabling the reduction of deficits and debt.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14213 AND issue_key = 'enviro_energy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14213, 'enviro_energy', 60, false, 'yea_supports',
         'Section 1 lists crude oil, natural gas, uranium, coal, biofuels, geothermal heat, hydropower, and critical minerals as assets for energy dominance.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14213, 'trump', 'issued', true, TIMESTAMPTZ '2025-02-14T00:00:00Z', u,
       'Signed Executive Order 14213 on 2025-02-14. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14213 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-20T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14213 document record, 90 FR 9945',
             us,
             'Signed 2025-02-14 and published 2025-02-20 at 90 FR 9945. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 35. Executive Order 14215 - Ensuring Accountability for All Agencies
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/24/2025-03063/ensuring-accountability-for-all-agencies';
  us := 'https://www.federalregister.gov/documents/2025/02/24/2025-03063/ensuring-accountability-for-all-agencies';

  SELECT id INTO m_executive_order_14215
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14215'
   LIMIT 1;

  IF m_executive_order_14215 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14215',
       'Ensuring Accountability for All Agencies',
       'Ensuring Accountability for All Agencies',
       'Signed 2025-02-18 and published at 90 FR 10447 on 2025-02-24. Required independent regulatory agencies to submit significant rules for White House review and placed them under presidential supervision, while carving out Federal Reserve monetary policy.',
       NULL, TIMESTAMPTZ '2025-02-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14215", "frCitation": "90 FR 10447", "frDocumentNumber": "2025-03063"}'::jsonb)
    RETURNING id INTO m_executive_order_14215;
  END IF;

  IF m_executive_order_14215 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14215 AND issue_key = 'checks_balances') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14215, 'checks_balances', 85, true, 'yea_supports',
         'Section 1 requires independent regulatory agencies to submit significant regulatory actions to OIRA. Sections 4 through 6 direct performance standards, apportionment review, and consultation with the Executive Office of the President.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14215 AND issue_key = 'civil_service_control') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14215, 'civil_service_control', 60, false, 'yea_supports',
         'Section 7 says the President and the Attorney General provide authoritative interpretations of law for the executive branch, and employees may not advance a contrary interpretation unless authorized.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14215 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14215, 'gov_regulation', 55, false, 'yea_supports',
         'Section 1 requires all executive departments and agencies, including independent agencies, to submit proposed and final significant regulatory actions to OIRA before publication.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14215, 'trump', 'issued', true, TIMESTAMPTZ '2025-02-18T00:00:00Z', u,
       'Signed Executive Order 14215 on 2025-02-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14215 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-24T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14215 document record, 90 FR 10447',
             us,
             'Signed 2025-02-18 and published 2025-02-24 at 90 FR 10447. The register''s disposition record for this document reads: ''Amends: EO 12866, September 30, 1993''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-24T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 36. Executive Order 14217 - Commencing the Reduction of the Federal Bureaucracy
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/25/2025-03133/commencing-the-reduction-of-the-federal-bureaucracy';
  us := 'https://www.federalregister.gov/documents/2025/02/25/2025-03133/commencing-the-reduction-of-the-federal-bureaucracy';

  SELECT id INTO m_executive_order_14217
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14217'
   LIMIT 1;

  IF m_executive_order_14217 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14217',
       'Commencing the Reduction of the Federal Bureaucracy',
       'Commencing the Reduction of the Federal Bureaucracy',
       'Signed 2025-02-19 and published at 90 FR 10577 on 2025-02-25. Ordered reduction of listed federal entities to the minimum required by law, rejected funding requests that conflict with that reduction, and terminated advisory committees and fellowship programs.',
       NULL, TIMESTAMPTZ '2025-02-19T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14217", "frCitation": "90 FR 10577", "frDocumentNumber": "2025-03133"}'::jsonb)
    RETURNING id INTO m_executive_order_14217;
  END IF;

  IF m_executive_order_14217 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14217 AND issue_key = 'cut_spending') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14217, 'cut_spending', 85, true, 'yea_supports',
         'Section 1 says the administration will dramatically reduce the size of the federal government. Section 2 eliminates non-statutory functions of listed entities, directs rejection of inconsistent funding requests, and terminates named advisory committees.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14217 AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14217, 'gov_waste', 75, false, 'yea_supports',
         'Section 2 directs elimination of Federal Executive Boards and termination of the Presidential Management Fellows Program, and termination of listed advisory committees.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14217 AND issue_key = 'federal_workforce_cuts') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14217, 'federal_workforce_cuts', 65, false, 'yea_supports',
         'Section 2(a) directs listed entities to reduce associated personnel to the minimum presence required by law, and section 2(e) terminates the Presidential Management Fellows Program.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14217 AND issue_key = 'usaid_foreign_aid') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14217, 'usaid_foreign_aid', 40, false, 'yea_supports',
         'Section 2(f)(i) directs the USAID Administrator to terminate the Advisory Committee on Voluntary Foreign Aid.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14217, 'trump', 'issued', true, TIMESTAMPTZ '2025-02-19T00:00:00Z', u,
       'Signed Executive Order 14217 on 2025-02-19. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14217 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14217 document record, 90 FR 10577',
             us,
             'Signed 2025-02-19 and published 2025-02-25 at 90 FR 10577. The register''s disposition record for this document reads: ''Revokes: Memo. of November 13, 1961; EO 13318, November 21, 2003 Amends: EO 13562, December 27, 2010 Amended by: EO 14410, June 3, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 37. Executive Order 14219 - Ensuring Lawful Governance and Implementing the President's "Department of Government Efficiency" Deregulatory Initiative
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/25/2025-03138/ensuring-lawful-governance-and-implementing-the-presidents-department-of-government-efficiency';
  us := 'https://www.federalregister.gov/documents/2025/02/25/2025-03138/ensuring-lawful-governance-and-implementing-the-presidents-department-of-government-efficiency';

  SELECT id INTO m_executive_order_14219
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14219'
   LIMIT 1;

  IF m_executive_order_14219 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14219',
       'Ensuring Lawful Governance and Implementing the President''s "Department of Government Efficiency" Deregulatory Initiative',
       'Ensuring Lawful Governance and Implementing the President''s "Department of Government Efficiency" Deregulatory Initiative',
       'Signed 2025-02-19 and published at 90 FR 10583 on 2025-02-25. Directed agencies to review regulations for legal defects and undue burdens and to rescind or modify those identified, with DOGE team leads involved.',
       NULL, TIMESTAMPTZ '2025-02-19T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14219", "frCitation": "90 FR 10583", "frDocumentNumber": "2025-03138"}'::jsonb)
    RETURNING id INTO m_executive_order_14219;
  END IF;

  IF m_executive_order_14219 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14219 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14219, 'gov_regulation', 95, true, 'yea_supports',
         'Section 2 directs agency heads, with DOGE Team Leads, to review regulations and identify classes for rescission or modification, including rules that impose significant costs or unduly burden small business.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14219 AND issue_key = 'doge') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14219, 'doge', 70, false, 'yea_supports',
         'Section 2 requires coordination with DOGE Team Leads, and section 4 requires consultation with DOGE Team Leads on potential new regulations.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14219 AND issue_key = 'econ_smallbiz') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14219, 'econ_smallbiz', 60, false, 'yea_supports',
         'Section 2(a)(vii) lists regulations that impose undue burdens on small business and impede private enterprise and entrepreneurship.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14219 AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14219, 'energy_production', 45, false, 'yea_supports',
         'Section 2(a)(vi) lists regulations that harm the national interest by significantly and unjustifiably impeding energy production, among other objectives.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14219 AND issue_key = 'checks_balances') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14219, 'checks_balances', 50, false, 'yea_supports',
         'Section 1 says ending federal overreach and restoring separation of powers is a priority. Section 2 lists unconstitutional regulations and regulations based on unlawful delegations of legislative power.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14219, 'trump', 'issued', true, TIMESTAMPTZ '2025-02-19T00:00:00Z', u,
       'Signed Executive Order 14219 on 2025-02-19. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14219 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14219 document record, 90 FR 10583',
             us,
             'Signed 2025-02-19 and published 2025-02-25 at 90 FR 10583. The register''s disposition record for this document reads: ''See: EO 12866, September 30, 1993; EO 13422, January 18, 2007; EO 14158, January 20, 2025; EO 14267, April 9, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 38. Executive Order 14220 - Addressing the Threat to National Security From Imports of Copper
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/28/2025-03439/addressing-the-threat-to-national-security-from-imports-of-copper';
  us := 'https://www.federalregister.gov/documents/2025/02/28/2025-03439/addressing-the-threat-to-national-security-from-imports-of-copper';

  SELECT id INTO m_executive_order_14220
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14220'
   LIMIT 1;

  IF m_executive_order_14220 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14220',
       'Addressing the Threat to National Security From Imports of Copper',
       'Addressing the Threat to National Security From Imports of Copper',
       'Signed 2025-02-25 and published at 90 FR 11001 on 2025-02-28. Directed a national-security investigation of copper imports under the trade expansion statute, including whether tariffs or quotas are necessary.',
       NULL, TIMESTAMPTZ '2025-02-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14220", "frCitation": "90 FR 11001", "frDocumentNumber": "2025-03439"}'::jsonb)
    RETURNING id INTO m_executive_order_14220;
  END IF;

  IF m_executive_order_14220 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14220 AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14220, 'tariffs_authority', 80, true, 'yea_supports',
         'Section 2 directs the Secretary of Commerce to investigate the national security effects of copper imports. Section 3 requires recommendations that may include tariffs, export controls, or incentives for domestic production.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14220 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14220, 'strong_defense', 70, false, 'yea_supports',
         'Section 1 says copper plays a vital role in defense applications and that import dependence threatens national security. Section 2 includes defense demand among investigation factors.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14220 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14220, 'econ_trade', 65, false, 'yea_supports',
         'Section 2 directs assessment of foreign government subsidies, overcapacity, predatory trade practices, and whether additional measures including tariffs or quotas are necessary.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14220 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14220, 'china_policy', 45, false, 'yea_supports',
         'Section 1 says a single foreign producer controls over 50 percent of global smelting capacity and four of the top five refining facilities.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14220 AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14220, 'permitting_reform', 40, false, 'yea_supports',
         'Section 3(b)(iii) requires policy recommendations for strengthening the copper supply chain through strategic investments, permitting reforms, and recycling.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14220, 'trump', 'issued', true, TIMESTAMPTZ '2025-02-25T00:00:00Z', u,
       'Signed Executive Order 14220 on 2025-02-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14220 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14220 document record, 90 FR 11001',
             us,
             'Signed 2025-02-25 and published 2025-02-28 at 90 FR 11001. The register''s disposition record for this document reads: ''See: Proc.10987, October 24, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-28T00:00:00Z');
    END IF;
  END IF;
END $$
