-- -----------------------------------------------------------------------------
-- Executive Enactment Record - wave 19: Trump-only record completion, batch 2.
--    Thirty second-term instruments of President Donald J. Trump not previously
--    on file: 23 executive orders, 2 presidential memoranda, 3 policy
--    proclamations, and the two sustained vetoes of December 29, 2025
--    (H.R. 131 and H.R. 504, 119th Congress).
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
-- Not filed here, on purpose: Executive Order 14387 (February 18, 2026) and the
-- December 23, 2026 glyphosate memorandum, which are being filed on the Trump
-- flagship branch, and the actions that branch files in waves 17 and 18.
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
  m_executive_order_14149                  integer;
  m_executive_order_14155                  integer;
  m_executive_order_14157                  integer;
  m_executive_order_14160                  integer;
  m_executive_order_14163                  integer;
  m_executive_order_14168                  integer;
  m_executive_order_14182                  integer;
  m_executive_order_14184                  integer;
  m_executive_order_14187                  integer;
  m_executive_order_14191                  integer;
  m_executive_order_14210                  integer;
  m_executive_order_14218                  integer;
  m_executive_order_14242                  integer;
  m_executive_order_14260                  integer;
  m_executive_order_14315                  integer;
  m_executive_order_14321                  integer;
  m_executive_order_14341                  integer;
  m_executive_order_14342                  integer;
  m_executive_order_14367                  integer;
  m_executive_order_14370                  integer;
  m_executive_order_14376                  integer;
  m_executive_order_14407                  integer;
  m_executive_order_14438                  integer;
  m_presidential_memorandum_90_fr_8247     integer;
  m_presidential_memorandum_90_fr_8753     integer;
  m_proclamation_10888                     integer;
  m_proclamation_10903                     integer;
  m_proclamation_10949                     integer;
  m_h_r_131_119th_congress                 integer;
  m_h_r_504_119th_congress                 integer;
  pos            integer;
  u              text;
  us             text;
BEGIN

  -- -----------------------------------------------------------------------------
  -- 1. Executive Order 14149 - Restoring Freedom of Speech and Ending Federal Censorship
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/28/2025-01902/restoring-freedom-of-speech-and-ending-federal-censorship';
  us := 'https://www.federalregister.gov/documents/2025/01/28/2025-01902/restoring-freedom-of-speech-and-ending-federal-censorship';

  SELECT id INTO m_executive_order_14149
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14149'
   LIMIT 1;

  IF m_executive_order_14149 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14149',
       'Restoring Freedom of Speech and Ending Federal Censorship',
       'Restoring Freedom of Speech and Ending Federal Censorship',
       'Signed 2025-01-20 and published at 90 FR 8243 on 2025-01-28. Made it federal policy that no federal officer or taxpayer resources may be used to unconstitutionally abridge Americans'' speech, and ordered the Attorney General to investigate federal censorship activity over the prior four-year span.',
       NULL, TIMESTAMPTZ '2025-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14149", "frCitation": "90 FR 8243", "frDocumentNumber": "2025-01902"}'::jsonb)
    RETURNING id INTO m_executive_order_14149;
  END IF;

  IF m_executive_order_14149 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14149 AND issue_key = 'free_speech') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14149, 'free_speech', 100, true, 'yea_supports',
         'Section 2 sets the policy to ''secure the right of the American people to engage in constitutionally protected speech'' and to ensure no federal officer or taxpayer resources are used to ''unconstitutionally abridge the free speech of any American citizen''. Section 3 bars agencies from acting contrary to that policy and directs the Attorney General to investigate federal activities over the last four-year span and recommend remedial actions.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14149, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-20T00:00:00Z', u,
       'Signed Executive Order 14149 on 2025-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14149 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14149 document record, 90 FR 8243',
             us,
             'Signed 2025-01-20 and published 2025-01-28 at 90 FR 8243. The register''s disposition record for this document reads: ''See: EO 14239, March 18, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 2. Executive Order 14155 - Withdrawing the United States From the World Health Organization
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/29/2025-01957/withdrawing-the-united-states-from-the-world-health-organization';
  us := 'https://www.federalregister.gov/documents/2025/01/29/2025-01957/withdrawing-the-united-states-from-the-world-health-organization';

  SELECT id INTO m_executive_order_14155
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14155'
   LIMIT 1;

  IF m_executive_order_14155 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14155',
       'Withdrawing the United States From the World Health Organization',
       'Withdrawing the United States From the World Health Organization',
       'Signed 2025-01-20 and published at 90 FR 8361 on 2025-01-29. Withdrew the United States from the World Health Organization, paused future transfers of U.S. funds and personnel to it, and ended negotiations on the WHO Pandemic Agreement.',
       NULL, TIMESTAMPTZ '2025-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14155", "frCitation": "90 FR 8361", "frDocumentNumber": "2025-01957"}'::jsonb)
    RETURNING id INTO m_executive_order_14155;
  END IF;

  IF m_executive_order_14155 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14155 AND issue_key = 'america_first_fp') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14155, 'america_first_fp', 90, true, 'yea_supports',
         'Section 2(a) states that the United States intends to withdraw from the WHO and revokes the January 20, 2021 letter that had retracted the 2020 withdrawal notice. Section 2(d) directs the Secretary of State and OMB to pause future transfers of U.S. Government funds, support or resources to the WHO and to recall personnel working with it. Section 4 directs the Secretary of State to cease negotiations on the WHO Pandemic Agreement and the International Health Regulations amendments.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14155 AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14155, 'pandemic_preparedness', 60, false, 'yea_opposes',
         'Section 2(d) pauses U.S. funds and recalls personnel from the WHO, the international body that coordinates disease monitoring and outbreak response, and section 2(e) directs the White House Office of Pandemic Preparedness and Response Policy to ''review, rescind, and replace the 2024 U.S. Global Health Security Strategy''. Section 4 ends U.S. participation in negotiating the WHO Pandemic Agreement. The secondary mapping records the withdrawal from international pandemic coordination, not a judgment on domestic preparedness spending.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14155, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-20T00:00:00Z', u,
       'Signed Executive Order 14155 on 2025-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14155 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14155 document record, 90 FR 8361',
             us,
             'Signed 2025-01-20 and published 2025-01-29 at 90 FR 8361. The register''s disposition record for this document reads: ''Revokes: EO 13987, January 20, 2021; Memo of July 15, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 3. Executive Order 14157 - Designating Cartels and Other Organizations as Foreign Terrorist Organizations and Specially Designated Global Terrorists
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/29/2025-02004/designating-cartels-and-other-organizations-as-foreign-terrorist-organizations-and-specially';
  us := 'https://www.federalregister.gov/documents/2025/01/29/2025-02004/designating-cartels-and-other-organizations-as-foreign-terrorist-organizations-and-specially';

  SELECT id INTO m_executive_order_14157
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14157'
   LIMIT 1;

  IF m_executive_order_14157 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14157',
       'Designating Cartels and Other Organizations as Foreign Terrorist Organizations and Specially Designated Global Terrorists',
       'Designating Cartels and Other Organizations as Foreign Terrorist Organizations and Specially Designated Global Terrorists',
       'Signed 2025-01-20 and published at 90 FR 8439 on 2025-01-29. Created a process to designate cartels, Tren de Aragua and MS-13 as Foreign Terrorist Organizations or Specially Designated Global Terrorists, and declared a national emergency over their threat.',
       NULL, TIMESTAMPTZ '2025-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14157", "frCitation": "90 FR 8439", "frDocumentNumber": "2025-02004"}'::jsonb)
    RETURNING id INTO m_executive_order_14157;
  END IF;

  IF m_executive_order_14157 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14157 AND issue_key = 'immig_fentanyl') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14157, 'immig_fentanyl', 100, true, 'yea_supports',
         'Section 1 creates a process by which certain international cartels and other organizations will be designated as Foreign Terrorist Organizations or Specially Designated Global Terrorists, and section 1(c) declares a national emergency under IEEPA. Section 2 sets the policy of ensuring ''the total elimination of these organizations'' presence in the United States''. Section 3(a) directs the Secretary of State to recommend designations within 14 days.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14157 AND issue_key = 'deportations') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14157, 'deportations', 70, false, 'yea_supports',
         'Section 3(b) directs the Attorney General and the Secretary of Homeland Security to ''make operational preparations regarding the implementation of any decision I make to invoke the Alien Enemies Act'' and ''to prepare such facilities as necessary to expedite the removal of those who may be designated under this order''.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14157, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-20T00:00:00Z', u,
       'Signed Executive Order 14157 on 2025-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14157 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14157 document record, 90 FR 8439',
             us,
             'Signed 2025-01-20 and published 2025-01-29 at 90 FR 8439. The register''s disposition record for this document reads: ''Amends: EO 13224, September 23, 2001; See: EO 14193, February 1, 2025; EO 14195, February 1, 2025; Notice of January 12, 2026 (91 FR 1665)''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 4. Executive Order 14160 - Protecting the Meaning and Value of American Citizenship
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/29/2025-02007/protecting-the-meaning-and-value-of-american-citizenship';
  us := 'https://www.federalregister.gov/documents/2025/01/29/2025-02007/protecting-the-meaning-and-value-of-american-citizenship';

  SELECT id INTO m_executive_order_14160
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14160'
   LIMIT 1;

  IF m_executive_order_14160 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14160',
       'Protecting the Meaning and Value of American Citizenship',
       'Protecting the Meaning and Value of American Citizenship',
       'Signed 2025-01-20 and published at 90 FR 8449 on 2025-01-29. Directed agencies not to issue or accept documents recognizing U.S. citizenship for children born here to a mother unlawfully present, or lawfully but temporarily present, when the father is not a citizen or lawful permanent resident.',
       NULL, TIMESTAMPTZ '2025-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14160", "frCitation": "90 FR 8449", "frDocumentNumber": "2025-02007"}'::jsonb)
    RETURNING id INTO m_executive_order_14160;
  END IF;

  IF m_executive_order_14160 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14160 AND issue_key = 'birthright_citizenship') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14160, 'birthright_citizenship', 100, true, 'yea_opposes',
         'Section 2(a) sets the policy that no department or agency shall issue documents recognizing United States citizenship, or accept documents purporting to recognize it, for persons born in the United States when the mother was unlawfully present and the father was not a U.S. citizen or lawful permanent resident, or when the mother''s presence was lawful but temporary and the father was not a citizen or lawful permanent resident. Section 2(b) applies this to persons born more than 30 days after the order. The key''s chip is keeping automatic citizenship for every child born on U.S. soil, so the order cuts against it.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14160, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-20T00:00:00Z', u,
       'Signed Executive Order 14160 on 2025-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14160 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14160 document record, 90 FR 8449',
             us,
             'Signed 2025-01-20 and published 2025-01-29 at 90 FR 8449. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 5. Executive Order 14163 - Realigning the United States Refugee Admissions Program
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/30/2025-02011/realigning-the-united-states-refugee-admissions-program';
  us := 'https://www.federalregister.gov/documents/2025/01/30/2025-02011/realigning-the-united-states-refugee-admissions-program';

  SELECT id INTO m_executive_order_14163
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14163'
   LIMIT 1;

  IF m_executive_order_14163 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14163',
       'Realigning the United States Refugee Admissions Program',
       'Realigning the United States Refugee Admissions Program',
       'Signed 2025-01-20 and published at 90 FR 8459 on 2025-01-30. Suspended entry of refugees under the U.S. Refugee Admissions Program and suspended decisions on refugee applications, with only case-by-case exceptions.',
       NULL, TIMESTAMPTZ '2025-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14163", "frCitation": "90 FR 8459", "frDocumentNumber": "2025-02011"}'::jsonb)
    RETURNING id INTO m_executive_order_14163;
  END IF;

  IF m_executive_order_14163 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14163 AND issue_key = 'immig_legal') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14163, 'immig_legal', 80, true, 'yea_opposes',
         'Section 3(a) proclaims under INA sections 212(f) and 215(a) that entry of refugees under the USRAP would be detrimental to the interests of the United States and directs that such entry be suspended. Section 3(b) suspends decisions on applications for refugee status. Section 3(c) allows case-by-case admissions only when jointly found to be in the national interest. Section 5 revokes Executive Order 14013 of February 4, 2021. The key''s chip is to expand and speed up legal immigration pathways, and refugees admitted through the USRAP are a legal admission channel, so suspending it cuts against the key.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14163, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-20T00:00:00Z', u,
       'Signed Executive Order 14163 on 2025-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14163 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-30T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14163 document record, 90 FR 8459',
             us,
             'Signed 2025-01-20 and published 2025-01-30 at 90 FR 8459. The register''s disposition record for this document reads: ''Revokes: EO 14013, February 4, 2021; See: Presidential Determination 2025-13, September 30, 2025; Presidential Determination 2026-14, May 21, 2026; Presidential Determination 2026-24, September 25, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 6. Executive Order 14168 - Defending Women From Gender Ideology Extremism and Restoring Biological Truth to the Federal Government
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/30/2025-02090/defending-women-from-gender-ideology-extremism-and-restoring-biological-truth-to-the-federal';
  us := 'https://www.federalregister.gov/documents/2025/01/30/2025-02090/defending-women-from-gender-ideology-extremism-and-restoring-biological-truth-to-the-federal';

  SELECT id INTO m_executive_order_14168
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14168'
   LIMIT 1;

  IF m_executive_order_14168 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14168',
       'Defending Women From Gender Ideology Extremism and Restoring Biological Truth to the Federal Government',
       'Defending Women From Gender Ideology Extremism and Restoring Biological Truth to the Federal Government',
       'Signed 2025-01-20 and published at 90 FR 8615 on 2025-01-30. Directed the federal government to recognize only two sexes, male and female, defined by biology, to list sex rather than gender identity on passports and federal records, and to end federal funding of gender ideology.',
       NULL, TIMESTAMPTZ '2025-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14168", "frCitation": "90 FR 8615", "frDocumentNumber": "2025-02090"}'::jsonb)
    RETURNING id INTO m_executive_order_14168;
  END IF;

  IF m_executive_order_14168 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14168 AND issue_key = 'lgbtq_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14168, 'lgbtq_rights', 100, true, 'yea_opposes',
         'Section 2 sets the policy ''to recognize two sexes, male and female'' and defines sex as an immutable biological classification that does not include gender identity. Section 3(d) directs that passports, visas and Global Entry cards reflect the holder''s sex as defined in the order. Section 3(e) directs agencies to remove statements that promote gender ideology and to ''end the Federal funding of gender ideology''. The order rescinds Executive Orders 13988, 14004, 14021 and 14075. The taxonomy keeps transgender questions about documents and federal policy on lgbtq_rights.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14168, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-20T00:00:00Z', u,
       'Signed Executive Order 14168 on 2025-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14168 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-30T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14168 document record, 90 FR 8615',
             us,
             'Signed 2025-01-20 and published 2025-01-30 at 90 FR 8615. The register''s disposition record for this document reads: ''Rescinds: EO 13988, January 20, 2021; EO 14004, January 25, 2021; EO 14021, March 8, 2021; EO 14075, June 15, 2022; See: EO 14183, January 27, 2025; EO 14185, January 27, 2025; EO 14201, February 5, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 7. Executive Order 14182 - Enforcing the Hyde Amendment
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/31/2025-02175/enforcing-the-hyde-amendment';
  us := 'https://www.federalregister.gov/documents/2025/01/31/2025-02175/enforcing-the-hyde-amendment';

  SELECT id INTO m_executive_order_14182
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14182'
   LIMIT 1;

  IF m_executive_order_14182 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14182',
       'Enforcing the Hyde Amendment',
       'Enforcing the Hyde Amendment',
       'Signed 2025-01-24 and published at 90 FR 8751 on 2025-01-31. Made it federal policy to end the use of federal taxpayer dollars to fund or promote elective abortion, and revoked two 2022 orders on abortion access.',
       NULL, TIMESTAMPTZ '2025-01-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14182", "frCitation": "90 FR 8751", "frDocumentNumber": "2025-02175"}'::jsonb)
    RETURNING id INTO m_executive_order_14182;
  END IF;

  IF m_executive_order_14182 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14182 AND issue_key = 'pro_life') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14182, 'pro_life', 100, true, 'yea_supports',
         'Section 1 states: ''It is the policy of the United States, in line with the Hyde Amendment, to end the forced use of Federal taxpayer dollars to fund or promote elective abortion.'' Section 2 revokes Executive Order 14076 of July 8, 2022 and Executive Order 14079 of August 3, 2022. Section 3 directs OMB to issue implementation guidance.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14182 AND issue_key = 'pro_choice') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14182, 'pro_choice', 70, false, 'yea_opposes',
         'The same provisions that end taxpayer funding or promotion of elective abortion, and that revoke Executive Orders 14076 and 14079, cut against the key of protecting abortion access and reproductive freedom.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14182, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-24T00:00:00Z', u,
       'Signed Executive Order 14182 on 2025-01-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14182 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-31T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14182 document record, 90 FR 8751',
             us,
             'Signed 2025-01-24 and published 2025-01-31 at 90 FR 8751. The register''s disposition record for this document reads: ''Revokes: EO 14076, July 8, 2022; EO 14079, August 3, 2022''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-31T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 8. Executive Order 14184 - Reinstating Service Members Discharged Under the Military's COVID-19 Vaccination Mandate
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/03/2025-02180/reinstating-service-members-discharged-under-the-militarys-covid-19-vaccination-mandate';
  us := 'https://www.federalregister.gov/documents/2025/02/03/2025-02180/reinstating-service-members-discharged-under-the-militarys-covid-19-vaccination-mandate';

  SELECT id INTO m_executive_order_14184
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14184'
   LIMIT 1;

  IF m_executive_order_14184 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14184',
       'Reinstating Service Members Discharged Under the Military''s COVID-19 Vaccination Mandate',
       'Reinstating Service Members Discharged Under the Military''s COVID-19 Vaccination Mandate',
       'Signed 2025-01-27 and published at 90 FR 8761 on 2025-02-03. Made reinstatement, former rank and full back pay available to service members discharged solely for refusing the COVID-19 vaccine.',
       NULL, TIMESTAMPTZ '2025-01-27T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14184", "frCitation": "90 FR 8761", "frDocumentNumber": "2025-02180"}'::jsonb)
    RETURNING id INTO m_executive_order_14184;
  END IF;

  IF m_executive_order_14184 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14184 AND issue_key = 'medical_freedom') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14184, 'medical_freedom', 90, true, 'yea_supports',
         'Section 2 directs the Secretary of Defense or Homeland Security to ''make reinstatement available to all members of the military (active and reserve) who were discharged solely for refusal to receive the COVID-19 vaccine'' and to let them revert to former rank and receive full back pay, benefits and bonuses. Section 1 calls the mandate ''an unfair, overbroad, and completely unnecessary burden on our service members''.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14184 AND issue_key = 'military_pay_families') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14184, 'military_pay_families', 60, false, 'yea_supports',
         'Section 2(b) directs that reinstated service members ''revert to their former rank and receive full back pay, benefits, bonus payments, or compensation''. The link is narrow: it restores pay lost by a specific group rather than raising pay across the force.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14184, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-27T00:00:00Z', u,
       'Signed Executive Order 14184 on 2025-01-27. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14184 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14184 document record, 90 FR 8761',
             us,
             'Signed 2025-01-27 and published 2025-02-03 at 90 FR 8761. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 9. Executive Order 14187 - Protecting Children From Chemical and Surgical Mutilation
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/03/2025-02194/protecting-children-from-chemical-and-surgical-mutilation';
  us := 'https://www.federalregister.gov/documents/2025/02/03/2025-02194/protecting-children-from-chemical-and-surgical-mutilation';

  SELECT id INTO m_executive_order_14187
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14187'
   LIMIT 1;

  IF m_executive_order_14187 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14187',
       'Protecting Children From Chemical and Surgical Mutilation',
       'Protecting Children From Chemical and Surgical Mutilation',
       'Signed 2025-01-28 and published at 90 FR 8771 on 2025-02-03. Made it federal policy not to fund, sponsor or support medical interventions for gender transition in people under 19, and directed agencies to end federal research and education grants to institutions that provide them.',
       NULL, TIMESTAMPTZ '2025-01-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14187", "frCitation": "90 FR 8771", "frDocumentNumber": "2025-02194"}'::jsonb)
    RETURNING id INTO m_executive_order_14187;
  END IF;

  IF m_executive_order_14187 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14187 AND issue_key = 'lgbtq_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14187, 'lgbtq_rights', 90, true, 'yea_opposes',
         'Section 1 states that it is the policy of the United States that it ''will not fund, sponsor, promote, assist, or support the so-called transition of a child from one sex to another''. Section 4 directs agencies providing research or education grants to medical institutions to ensure those institutions end such procedures. Section 5 directs HHS to act through Medicare and Medicaid conditions of participation and other authorities. The taxonomy keeps transgender care questions on lgbtq_rights.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14187, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-28T00:00:00Z', u,
       'Signed Executive Order 14187 on 2025-01-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14187 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14187 document record, 90 FR 8771',
             us,
             'Signed 2025-01-28 and published 2025-02-03 at 90 FR 8771. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 10. Executive Order 14191 - Expanding Educational Freedom and Opportunity for Families
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/03/2025-02233/expanding-educational-freedom-and-opportunity-for-families';
  us := 'https://www.federalregister.gov/documents/2025/02/03/2025-02233/expanding-educational-freedom-and-opportunity-for-families';

  SELECT id INTO m_executive_order_14191
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14191'
   LIMIT 1;

  IF m_executive_order_14191 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14191',
       'Expanding Educational Freedom and Opportunity for Families',
       'Expanding Educational Freedom and Opportunity for Families',
       'Signed 2025-01-29 and published at 90 FR 8859 on 2025-02-03. Directed the Education Department to guide states on using federal formula funds for K-12 educational choice, and directed reviews of how federal grants, child-care block grants, military and Bureau of Indian Education funds could support private, faith-based or charter options.',
       NULL, TIMESTAMPTZ '2025-01-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14191", "frCitation": "90 FR 8859", "frDocumentNumber": "2025-02233"}'::jsonb)
    RETURNING id INTO m_executive_order_14191;
  END IF;

  IF m_executive_order_14191 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14191 AND issue_key = 'school_choice') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14191, 'school_choice', 100, true, 'yea_supports',
         'Section 2 states: ''It is the policy of my Administration to support parents in choosing and directing the upbringing and education of their children.'' Section 3 directs the Secretary of Education to issue guidance on how states can use federal formula funds to support K-12 educational choice initiatives. Sections 5 through 7 direct HHS, Defense and Interior to examine using block grants and department funds so families can choose private, faith-based or public charter schools.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14191 AND issue_key = 'edu_parental') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14191, 'edu_parental', 70, false, 'yea_supports',
         'Section 2 states the policy ''to support parents in choosing and directing the upbringing and education of their children'', which gives parents more say over where and how their children are taught.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14191, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-29T00:00:00Z', u,
       'Signed Executive Order 14191 on 2025-01-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14191 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14191 document record, 90 FR 8859',
             us,
             'Signed 2025-01-29 and published 2025-02-03 at 90 FR 8859. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 11. Executive Order 14210 - Implementing the President's "Department of Government Efficiency" Workforce Optimization Initiative
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/14/2025-02762/implementing-the-presidents-department-of-government-efficiency-workforce-optimization-initiative';
  us := 'https://www.federalregister.gov/documents/2025/02/14/2025-02762/implementing-the-presidents-department-of-government-efficiency-workforce-optimization-initiative';

  SELECT id INTO m_executive_order_14210
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14210'
   LIMIT 1;

  IF m_executive_order_14210 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14210',
       'Implementing the President''s "Department of Government Efficiency" Workforce Optimization Initiative',
       'Implementing the President''s "Department of Government Efficiency" Workforce Optimization Initiative',
       'Signed 2025-02-11 and published at 90 FR 9669 on 2025-02-14. Required agencies to hire no more than one employee for every four who leave, and to prepare large-scale reductions in force, as part of the DOGE workforce optimization initiative.',
       NULL, TIMESTAMPTZ '2025-02-11T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14210", "frCitation": "90 FR 9669", "frDocumentNumber": "2025-02762"}'::jsonb)
    RETURNING id INTO m_executive_order_14210;
  END IF;

  IF m_executive_order_14210 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14210 AND issue_key = 'federal_workforce_cuts') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14210, 'federal_workforce_cuts', 100, true, 'yea_supports',
         'Section 3(a) requires that each agency ''hire no more than one employee for every four employees that depart''. Section 3(c) directs agency heads to ''promptly undertake preparations to initiate large-scale reductions in force (RIFs)'' and to separate temporary employees and reemployed annuitants in areas likely to be subject to them.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14210 AND issue_key = 'doge') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14210, 'doge', 80, false, 'yea_supports',
         'Section 3(b) requires new career hiring decisions to be made in consultation with the agency''s DOGE Team Lead, bars filling vacancies the DOGE Team Lead assesses should not be filled unless the agency head decides otherwise, and requires monthly hiring reports to the USDS Administrator.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14210 AND issue_key = 'cut_spending') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14210, 'cut_spending', 60, false, 'yea_supports',
         'Section 1 says the order begins a transformation of the federal bureaucracy ''by eliminating waste, bloat, and insularity'', and section 3 pairs a one-for-four hiring ratio with large-scale reductions in force.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14210, 'trump', 'issued', true, TIMESTAMPTZ '2025-02-11T00:00:00Z', u,
       'Signed Executive Order 14210 on 2025-02-11. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14210 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14210 document record, 90 FR 9669',
             us,
             'Signed 2025-02-11 and published 2025-02-14 at 90 FR 9669. The register''s disposition record for this document reads: ''See: EO 14158, January 20, 2025; EO 14170, January 20, 2025; Presidential Memorandum, January 20, 2025; EO 14356, October 15, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 12. Executive Order 14218 - Ending Taxpayer Subsidization of Open Borders
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/25/2025-03137/ending-taxpayer-subsidization-of-open-borders';
  us := 'https://www.federalregister.gov/documents/2025/02/25/2025-03137/ending-taxpayer-subsidization-of-open-borders';

  SELECT id INTO m_executive_order_14218
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14218'
   LIMIT 1;

  IF m_executive_order_14218 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14218',
       'Ending Taxpayer Subsidization of Open Borders',
       'Ending Taxpayer Subsidization of Open Borders',
       'Signed 2025-02-19 and published at 90 FR 10581 on 2025-02-25. Directed every agency to identify federally funded programs that let people in the country illegally receive benefits and to align them with the 1996 welfare law, and to tighten eligibility checks.',
       NULL, TIMESTAMPTZ '2025-02-19T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14218", "frCitation": "90 FR 10581", "frDocumentNumber": "2025-03137"}'::jsonb)
    RETURNING id INTO m_executive_order_14218;
  END IF;

  IF m_executive_order_14218 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14218 AND issue_key = 'immigrant_benefits') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14218, 'immigrant_benefits', 100, true, 'yea_supports',
         'Section 2(a) directs each agency head to identify federally funded programs that permit illegal aliens to obtain any cash or non-cash public benefit and align them with the Personal Responsibility and Work Opportunity Reconciliation Act, and to enhance eligibility verification so benefits exclude any ineligible alien unlawfully present. Section 2(c) directs agencies to refer improper receipt of benefits to Justice and Homeland Security.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14218 AND issue_key = 'sanctuary_cities') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14218, 'sanctuary_cities', 60, false, 'yea_supports',
         'Section 2(a)(ii) directs agencies to ensure that federal payments to states and localities do not, by design or effect, ''facilitate the subsidization or promotion of illegal immigration, or abet so-called sanctuary policies that seek to shield illegal aliens from deportation''.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14218, 'trump', 'issued', true, TIMESTAMPTZ '2025-02-19T00:00:00Z', u,
       'Signed Executive Order 14218 on 2025-02-19. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14218 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14218 document record, 90 FR 10581',
             us,
             'Signed 2025-02-19 and published 2025-02-25 at 90 FR 10581. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 13. Executive Order 14242 - Improving Education Outcomes by Empowering Parents, States, and Communities
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/03/25/2025-05213/improving-education-outcomes-by-empowering-parents-states-and-communities';
  us := 'https://www.federalregister.gov/documents/2025/03/25/2025-05213/improving-education-outcomes-by-empowering-parents-states-and-communities';

  SELECT id INTO m_executive_order_14242
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14242'
   LIMIT 1;

  IF m_executive_order_14242 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14242',
       'Improving Education Outcomes by Empowering Parents, States, and Communities',
       'Improving Education Outcomes by Empowering Parents, States, and Communities',
       'Signed 2025-03-20 and published at 90 FR 13679 on 2025-03-25. Directed the Education Secretary to take all necessary steps to facilitate closing the Department of Education and return authority over education to states and local communities.',
       NULL, TIMESTAMPTZ '2025-03-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14242", "frCitation": "90 FR 13679", "frDocumentNumber": "2025-05213"}'::jsonb)
    RETURNING id INTO m_executive_order_14242;
  END IF;

  IF m_executive_order_14242 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14242 AND issue_key = 'states_federal_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14242, 'states_federal_power', 80, true, 'yea_supports',
         'Section 2(a) directs the Secretary of Education, to the maximum extent appropriate and permitted by law, to ''take all necessary steps to facilitate the closure of the Department of Education and return authority over education to the States and local communities''. Section 1 says the Department''s main functions ''can, and should, be returned to the States''.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14242 AND issue_key = 'end_dei') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14242, 'end_dei', 60, false, 'yea_supports',
         'Section 2(b) directs the Secretary to ensure allocation of Department funds is subject to compliance with ''the requirement that any program or activity receiving Federal assistance terminate illegal discrimination obscured under the label diversity, equity, and inclusion or similar terms and programs promoting gender ideology''.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14242, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-20T00:00:00Z', u,
       'Signed Executive Order 14242 on 2025-03-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14242 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14242 document record, 90 FR 13679',
             us,
             'Signed 2025-03-20 and published 2025-03-25 at 90 FR 13679. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-03-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 14. Executive Order 14260 - Protecting American Energy From State Overreach
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/14/2025-06379/protecting-american-energy-from-state-overreach';
  us := 'https://www.federalregister.gov/documents/2025/04/14/2025-06379/protecting-american-energy-from-state-overreach';

  SELECT id INTO m_executive_order_14260
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14260'
   LIMIT 1;

  IF m_executive_order_14260 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14260',
       'Protecting American Energy From State Overreach',
       'Protecting American Energy From State Overreach',
       'Signed 2025-04-08 and published at 90 FR 15513 on 2025-04-14. Directed the Attorney General to identify state and local laws that burden domestic energy production, including state climate laws, and to act to stop their enforcement.',
       NULL, TIMESTAMPTZ '2025-04-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14260", "frCitation": "90 FR 15513", "frDocumentNumber": "2025-06379"}'::jsonb)
    RETURNING id INTO m_executive_order_14260;
  END IF;

  IF m_executive_order_14260 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14260 AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14260, 'energy_production', 90, true, 'yea_supports',
         'Section 1 states the administration''s commitment to ''unleashing American energy'' by removing impediments to domestic oil, natural gas, coal, hydropower, geothermal, biofuel, critical mineral and nuclear resources, and criticizes state climate laws. Section 2 directs the Attorney General to identify state and local laws burdening energy and to recommend action to stop enforcement of those found illegal.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14260 AND issue_key = 'climate_action') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14260, 'climate_action', 70, false, 'yea_opposes',
         'Section 1 describes state ''climate change'' laws, including New York''s and Vermont''s climate superfund laws and California''s carbon caps, as burdens on American energy, and section 2 directs the Attorney General to identify and challenge such state laws.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14260 AND issue_key = 'states_federal_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14260, 'states_federal_power', 60, false, 'yea_opposes',
         'Section 2 directs the Attorney General to identify state and local laws and causes of action affecting energy and to recommend presidential or legislative action ''necessary to stop the enforcement of State laws'' identified as illegal, which cuts against letting a state''s choice stand.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14260, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-08T00:00:00Z', u,
       'Signed Executive Order 14260 on 2025-04-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14260 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14260 document record, 90 FR 15513',
             us,
             'Signed 2025-04-08 and published 2025-04-14 at 90 FR 15513. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 15. Executive Order 14315 - Ending Market Distorting Subsidies for Unreliable, Foreign-Controlled Energy Sources
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/07/10/2025-12961/ending-market-distorting-subsidies-for-unreliable-foreign-controlled-energy-sources';
  us := 'https://www.federalregister.gov/documents/2025/07/10/2025-12961/ending-market-distorting-subsidies-for-unreliable-foreign-controlled-energy-sources';

  SELECT id INTO m_executive_order_14315
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14315'
   LIMIT 1;

  IF m_executive_order_14315 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14315',
       'Ending Market Distorting Subsidies for Unreliable, Foreign-Controlled Energy Sources',
       'Ending Market Distorting Subsidies for Unreliable, Foreign-Controlled Energy Sources',
       'Signed 2025-07-07 and published at 90 FR 30821 on 2025-07-10. Directed Treasury to strictly enforce the end of clean electricity tax credits for wind and solar, and Interior to remove preferences for wind and solar facilities.',
       NULL, TIMESTAMPTZ '2025-07-07T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14315", "frCitation": "90 FR 30821", "frDocumentNumber": "2025-12961"}'::jsonb)
    RETURNING id INTO m_executive_order_14315;
  END IF;

  IF m_executive_order_14315 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14315 AND issue_key = 'climate_action') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14315, 'climate_action', 90, true, 'yea_opposes',
         'Section 2 sets the policy to ''rapidly eliminate the market distortions and costs imposed on taxpayers by so-called green energy subsidies''. Section 3 directs the Treasury to strictly enforce termination of the clean electricity production and investment tax credits under sections 45Y and 48E for wind and solar facilities. Section 4 directs Interior to eliminate preferences for wind and solar compared with dispatchable sources.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14315 AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14315, 'energy_production', 60, false, 'yea_supports',
         'Section 1 says subsidized wind and solar projects ''displace affordable, reliable, dispatchable domestic energy sources'' and that ending the subsidies ''is vital to energy dominance''.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14315, 'trump', 'issued', true, TIMESTAMPTZ '2025-07-07T00:00:00Z', u,
       'Signed Executive Order 14315 on 2025-07-07. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14315 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-07-10T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14315 document record, 90 FR 30821',
             us,
             'Signed 2025-07-07 and published 2025-07-10 at 90 FR 30821. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-07-10T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 16. Executive Order 14321 - Ending Crime and Disorder on America's Streets
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/07/29/2025-14391/ending-crime-and-disorder-on-americas-streets';
  us := 'https://www.federalregister.gov/documents/2025/07/29/2025-14391/ending-crime-and-disorder-on-americas-streets';

  SELECT id INTO m_executive_order_14321
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14321'
   LIMIT 1;

  IF m_executive_order_14321 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14321',
       'Ending Crime and Disorder on America''s Streets',
       'Ending Crime and Disorder on America''s Streets',
       'Signed 2025-07-24 and published at 90 FR 35817 on 2025-07-29. Directed federal action to encourage civil commitment of people with mental illness living on the streets, and to favor grant applicants that enforce bans on urban camping, loitering and open drug use.',
       NULL, TIMESTAMPTZ '2025-07-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14321", "frCitation": "90 FR 35817", "frDocumentNumber": "2025-14391"}'::jsonb)
    RETURNING id INTO m_executive_order_14321;
  END IF;

  IF m_executive_order_14321 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14321 AND issue_key = 'homeless') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14321, 'homeless', 90, true, 'yea_supports',
         'Section 2 directs the Attorney General to seek reversal of precedents and consent decrees that impede civil commitment of people with mental illness living on the streets, and to help states adopt flexible commitment standards. Section 3 directs agencies to consider giving grant priority to jurisdictions that enforce prohibitions on open illicit drug use, urban camping, loitering and squatting. The key''s chip includes keeping public spaces clear.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14321 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14321, 'tough_on_crime', 70, false, 'yea_supports',
         'Section 1 says the administration ''will take a new approach focused on protecting public safety''. Section 3(b)(ii) directs the Attorney General to make Emergency Federal Law Enforcement Assistance funds available to support encampment removal where public safety is at risk.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14321 AND issue_key = 'health_mental') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14321, 'health_mental', 60, false, 'yea_supports',
         'Section 2 supports civil commitment and treatment of individuals with mental illness, and section 4 directs HHS to assist assisted outpatient treatment programs and directs the Attorney General to prioritize funding for drug courts and mental health courts.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14321, 'trump', 'issued', true, TIMESTAMPTZ '2025-07-24T00:00:00Z', u,
       'Signed Executive Order 14321 on 2025-07-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14321 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-07-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14321 document record, 90 FR 35817',
             us,
             'Signed 2025-07-24 and published 2025-07-29 at 90 FR 35817. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-07-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 17. Executive Order 14341 - Prosecuting Burning of the American Flag
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/08/28/2025-16616/prosecuting-burning-of-the-american-flag';
  us := 'https://www.federalregister.gov/documents/2025/08/28/2025-16616/prosecuting-burning-of-the-american-flag';

  SELECT id INTO m_executive_order_14341
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14341'
   LIMIT 1;

  IF m_executive_order_14341 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14341',
       'Prosecuting Burning of the American Flag',
       'Prosecuting Burning of the American Flag',
       'Signed 2025-08-25 and published at 90 FR 42127 on 2025-08-28. Directed the Attorney General to prioritize enforcement against flag desecration that violates content-neutral laws, and directed immigration consequences for foreign nationals who desecrate the flag.',
       NULL, TIMESTAMPTZ '2025-08-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14341", "frCitation": "90 FR 42127", "frDocumentNumber": "2025-16616"}'::jsonb)
    RETURNING id INTO m_executive_order_14341;
  END IF;

  IF m_executive_order_14341 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14341 AND issue_key = 'flag_burning') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14341, 'flag_burning', 100, true, 'yea_supports',
         'Section 2(a) directs the Attorney General to ''prioritize the enforcement to the fullest extent possible of our Nation''s criminal and civil laws against acts of American Flag desecration that violate applicable, content-neutral laws''. Section 2(c) directs vigorous prosecution and possible litigation to clarify First Amendment exceptions. Section 2(d) directs denial or revocation of visas and immigration benefits, or removal, for foreign nationals who engage in flag desecration where federal law permits.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14341, 'trump', 'issued', true, TIMESTAMPTZ '2025-08-25T00:00:00Z', u,
       'Signed Executive Order 14341 on 2025-08-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14341 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14341 document record, 90 FR 42127',
             us,
             'Signed 2025-08-25 and published 2025-08-28 at 90 FR 42127. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-08-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 18. Executive Order 14342 - Taking Steps To End Cashless Bail To Protect Americans
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/08/28/2025-16618/taking-steps-to-end-cashless-bail-to-protect-americans';
  us := 'https://www.federalregister.gov/documents/2025/08/28/2025-16618/taking-steps-to-end-cashless-bail-to-protect-americans';

  SELECT id INTO m_executive_order_14342
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14342'
   LIMIT 1;

  IF m_executive_order_14342 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14342',
       'Taking Steps To End Cashless Bail To Protect Americans',
       'Taking Steps To End Cashless Bail To Protect Americans',
       'Signed 2025-08-25 and published at 90 FR 42129 on 2025-08-28. Directed the Attorney General to list jurisdictions that have substantially eliminated cash bail, and agencies to identify federal funds to those jurisdictions that may be suspended or terminated.',
       NULL, TIMESTAMPTZ '2025-08-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14342", "frCitation": "90 FR 42129", "frDocumentNumber": "2025-16618"}'::jsonb)
    RETURNING id INTO m_executive_order_14342;
  END IF;

  IF m_executive_order_14342 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14342 AND issue_key = 'bail_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14342, 'bail_reform', 100, true, 'yea_opposes',
         'Section 1 states the policy that federal resources should not support jurisdictions with cashless bail policies. Section 2(a) directs the Attorney General to list jurisdictions that have substantially eliminated cash bail for certain offenses, and section 2(b) directs agencies to identify federal funds to those jurisdictions that may be suspended or terminated. The key''s support pole is ending or limiting cash bail, so the order cuts against it.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14342 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14342, 'tough_on_crime', 70, false, 'yea_supports',
         'Section 1 says public safety ''requires incarcerating individuals whose pending criminal charges or criminal history demonstrate a clear ongoing risk to society'' and that the administration will require policies ''incarcerating individuals who are known threats''.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14342, 'trump', 'issued', true, TIMESTAMPTZ '2025-08-25T00:00:00Z', u,
       'Signed Executive Order 14342 on 2025-08-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14342 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14342 document record, 90 FR 42129',
             us,
             'Signed 2025-08-25 and published 2025-08-28 at 90 FR 42129. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-08-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 19. Executive Order 14367 - Designating Fentanyl as a Weapon of Mass Destruction
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/12/18/2025-23417/designating-fentanyl-as-a-weapon-of-mass-destruction';
  us := 'https://www.federalregister.gov/documents/2025/12/18/2025-23417/designating-fentanyl-as-a-weapon-of-mass-destruction';

  SELECT id INTO m_executive_order_14367
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14367'
   LIMIT 1;

  IF m_executive_order_14367 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14367',
       'Designating Fentanyl as a Weapon of Mass Destruction',
       'Designating Fentanyl as a Weapon of Mass Destruction',
       'Signed 2025-12-15 and published at 90 FR 59365 on 2025-12-18. Designated illicit fentanyl and its core precursor chemicals as weapons of mass destruction and directed prosecutions, financial actions and military support against fentanyl trafficking.',
       NULL, TIMESTAMPTZ '2025-12-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14367", "frCitation": "90 FR 59365", "frDocumentNumber": "2025-23417"}'::jsonb)
    RETURNING id INTO m_executive_order_14367;
  END IF;

  IF m_executive_order_14367 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14367 AND issue_key = 'immig_fentanyl') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14367, 'immig_fentanyl', 100, true, 'yea_supports',
         'Section 1 states: ''I hereby designate illicit fentanyl and its core precursor chemicals as Weapons of Mass Destruction (WMD).'' Section 2 directs the Attorney General to pursue fentanyl trafficking investigations and prosecutions, State and Treasury to act against assets and financial institutions involved, and Homeland Security to identify fentanyl smuggling networks.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14367 AND issue_key = 'opioid_crisis') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14367, 'opioid_crisis', 60, false, 'yea_supports',
         'Section 1 notes that ''hundreds of thousands of Americans have died from fentanyl overdoses'' and section 2 directs agencies to ''eliminate the threat of illicit fentanyl and its core precursor chemicals''. The link is to supply and trafficking rather than treatment funding.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14367, 'trump', 'issued', true, TIMESTAMPTZ '2025-12-15T00:00:00Z', u,
       'Signed Executive Order 14367 on 2025-12-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14367 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-12-18T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14367 document record, 90 FR 59365',
             us,
             'Signed 2025-12-15 and published 2025-12-18 at 90 FR 59365. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-12-18T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 20. Executive Order 14370 - Increasing Medical Marijuana and Cannabidiol Research
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/12/23/2025-23846/increasing-medical-marijuana-and-cannabidiol-research';
  us := 'https://www.federalregister.gov/documents/2025/12/23/2025-23846/increasing-medical-marijuana-and-cannabidiol-research';

  SELECT id INTO m_executive_order_14370
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14370'
   LIMIT 1;

  IF m_executive_order_14370 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14370',
       'Increasing Medical Marijuana and Cannabidiol Research',
       'Increasing Medical Marijuana and Cannabidiol Research',
       'Signed 2025-12-18 and published at 90 FR 60541 on 2025-12-23. Directed the Attorney General to complete the rulemaking to move marijuana from Schedule I to Schedule III, and directed work with Congress on access to full-spectrum CBD products.',
       NULL, TIMESTAMPTZ '2025-12-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14370", "frCitation": "90 FR 60541", "frDocumentNumber": "2025-23846"}'::jsonb)
    RETURNING id INTO m_executive_order_14370;
  END IF;

  IF m_executive_order_14370 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14370 AND issue_key = 'cannabis_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14370, 'cannabis_reform', 90, true, 'yea_supports',
         'Section 2(a) directs the Attorney General to ''take all necessary steps to complete the rulemaking process related to rescheduling marijuana to Schedule III of the CSA in an expeditious manner in accordance with Federal law''. Section 2(b) directs work with Congress to update the definition of hemp-derived cannabinoid products to allow access to appropriate full-spectrum CBD products.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14370, 'trump', 'issued', true, TIMESTAMPTZ '2025-12-18T00:00:00Z', u,
       'Signed Executive Order 14370 on 2025-12-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14370 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-12-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14370 document record, 90 FR 60541',
             us,
             'Signed 2025-12-18 and published 2025-12-23 at 90 FR 60541. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-12-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 21. Executive Order 14376 - Stopping Wall Street From Competing With Main Street Homebuyers
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/01/23/2026-01424/stopping-wall-street-from-competing-with-main-street-homebuyers';
  us := 'https://www.federalregister.gov/documents/2026/01/23/2026-01424/stopping-wall-street-from-competing-with-main-street-homebuyers';

  SELECT id INTO m_executive_order_14376
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14376'
   LIMIT 1;

  IF m_executive_order_14376 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14376',
       'Stopping Wall Street From Competing With Main Street Homebuyers',
       'Stopping Wall Street From Competing With Main Street Homebuyers',
       'Signed 2026-01-20 and published at 91 FR 3023 on 2026-01-23. Made it policy that large institutional investors should not buy single-family homes that families could otherwise purchase, and directed agencies to stop facilitating such purchases and to promote sales to owner-occupants.',
       NULL, TIMESTAMPTZ '2026-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14376", "frCitation": "91 FR 3023", "frDocumentNumber": "2026-01424"}'::jsonb)
    RETURNING id INTO m_executive_order_14376;
  END IF;

  IF m_executive_order_14376 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14376 AND issue_key = 'institutional_homebuyers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14376, 'institutional_homebuyers', 100, true, 'yea_supports',
         'Section 1 states: ''it is the policy of my Administration that large institutional investors should not buy single-family homes that could otherwise be purchased by families.'' Section 3 directs agencies and government-sponsored enterprises to stop facilitating acquisition of such homes by large institutional investors and to promote sales to owner-occupants. Section 5 directs a legislative recommendation to codify the policy.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14376 AND issue_key = 'housing_first_time') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14376, 'housing_first_time', 70, false, 'yea_supports',
         'Section 1 says homeownership has become out of reach ''especially first-time homebuyers'' and that young families cannot compete for starter homes with Wall Street firms, and states the purpose of increasing ''the paths to homeownership''.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14376 AND issue_key = 'housing') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14376, 'housing', 60, false, 'yea_supports',
         'Section 1 states the purpose ''to preserve the supply of single-family homes for American families and increase the paths to homeownership''.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14376, 'trump', 'issued', true, TIMESTAMPTZ '2026-01-20T00:00:00Z', u,
       'Signed Executive Order 14376 on 2026-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14376 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-01-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14376 document record, 91 FR 3023',
             us,
             'Signed 2026-01-20 and published 2026-01-23 at 91 FR 3023. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-01-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 22. Executive Order 14407 - Realigning United States Core Childhood Vaccine Recommendations With Best Practices From Peer, Developed Countries
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/06/03/2026-11180/realigning-united-states-core-childhood-vaccine-recommendations-with-best-practices-from-peer';
  us := 'https://www.federalregister.gov/documents/2026/06/03/2026-11180/realigning-united-states-core-childhood-vaccine-recommendations-with-best-practices-from-peer';

  SELECT id INTO m_executive_order_14407
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14407'
   LIMIT 1;

  IF m_executive_order_14407 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14407',
       'Realigning United States Core Childhood Vaccine Recommendations With Best Practices From Peer, Developed Countries',
       'Realigning United States Core Childhood Vaccine Recommendations With Best Practices From Peer, Developed Countries',
       'Signed 2026-05-29 and published at 91 FR 33575 on 2026-06-03. Directed CDC and its vaccine advisory committee to review and update the childhood vaccine schedule toward peer-country practice, with flexibility for parents and doctors, while keeping recommended vaccines covered.',
       NULL, TIMESTAMPTZ '2026-05-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14407", "frCitation": "91 FR 33575", "frDocumentNumber": "2026-11180"}'::jsonb)
    RETURNING id INTO m_executive_order_14407;
  END IF;

  IF m_executive_order_14407 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14407 AND issue_key = 'medical_freedom') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14407, 'medical_freedom', 80, true, 'yea_supports',
         'Section 1 says the administration is ''committed to protecting religious liberty and parental authority''. Section 2(b) directs CDC and ACIP to review the scientific assessment and update the childhood and adolescent vaccine schedule, considering ''ways to provide maximum flexibility to parents and doctors''. Section 2(c) says immunizations on the schedule should continue to be covered without cost sharing.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14407 AND issue_key = 'religious_liberty') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14407, 'religious_liberty', 50, false, 'yea_supports',
         'Section 2(c) directs agencies to align immunization actions with the CDC schedule, ''including fulfilling all legal obligations with respect to parental authority, religious freedom, disability accommodations, and equal protection under the law''.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14407, 'trump', 'issued', true, TIMESTAMPTZ '2026-05-29T00:00:00Z', u,
       'Signed Executive Order 14407 on 2026-05-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14407 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-06-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14407 document record, 91 FR 33575',
             us,
             'Signed 2026-05-29 and published 2026-06-03 at 91 FR 33575. The register''s disposition record for this document reads: ''See: EO 14420, August 10, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-06-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 23. Executive Order 14438 - Decreasing Housing Costs for the American People
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/10/28/2026-22051/decreasing-housing-costs-for-the-american-people';
  us := 'https://www.federalregister.gov/documents/2026/10/28/2026-22051/decreasing-housing-costs-for-the-american-people';

  SELECT id INTO m_executive_order_14438
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14438'
   LIMIT 1;

  IF m_executive_order_14438 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14438',
       'Decreasing Housing Costs for the American People',
       'Decreasing Housing Costs for the American People',
       'Signed 2026-10-22 and published at 91 FR 68007 on 2026-10-28. Directed pilot programs to cancel mortgage insurance proactively and cut title insurance costs on refinancing, lower USDA and VA direct loan rates, and set up a task force on manufactured housing.',
       NULL, TIMESTAMPTZ '2026-10-22T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14438", "frCitation": "91 FR 68007", "frDocumentNumber": "2026-22051"}'::jsonb)
    RETURNING id INTO m_executive_order_14438;
  END IF;

  IF m_executive_order_14438 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14438 AND issue_key = 'housing') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14438, 'housing', 90, true, 'yea_supports',
         'Section 1 states the policy ''to reduce regulatory barriers to mortgage origination and costs impeding homeownership''. Section 2 directs a pilot for proactive cancellation of mortgage insurance. Section 4 directs expansion of a title acceptance program in lieu of lender''s title insurance on eligible refinances, with savings passed to borrowers. Section 5 directs USDA and VA to reduce interest rates on direct single-family loans.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14438 AND issue_key = 'housing_build') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14438, 'housing_build', 70, false, 'yea_supports',
         'Section 3 establishes the Task Force on Manufactured Housing Innovation to recommend ways to eliminate federal requirements and duplicative reviews that impede manufactured and factory-built housing, and to evaluate incentives for state and local adoption of standardized permitting.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14438 AND issue_key = 'cost_living') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14438, 'cost_living', 50, false, 'yea_supports',
         'Sections 2, 4 and 5 aim to reduce mortgage insurance, title insurance and direct loan interest costs for homeowners, which lowers a household''s housing costs.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14438, 'trump', 'issued', true, TIMESTAMPTZ '2026-10-22T00:00:00Z', u,
       'Signed Executive Order 14438 on 2026-10-22. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14438 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-10-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14438 document record, 91 FR 68007',
             us,
             'Signed 2026-10-22 and published 2026-10-28 at 91 FR 68007. The register''s disposition record for this document reads: ''See: EO 14394, March 13, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-10-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 24. Presidential Memorandum, 90 FR 8247 - Hiring Freeze
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/28/2025-01905/hiring-freeze';
  us := 'https://www.federalregister.gov/documents/2025/01/28/2025-01905/hiring-freeze';

  SELECT id INTO m_presidential_memorandum_90_fr_8247
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 90 FR 8247'
   LIMIT 1;

  IF m_presidential_memorandum_90_fr_8247 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 8247',
       'Hiring Freeze',
       'Hiring Freeze',
       'Signed 2025-01-20 and published at 90 FR 8247 on 2025-01-28. Froze hiring of federal civilian employees across the executive branch and ordered a plan to reduce the federal workforce through efficiency improvements and attrition.',
       NULL, TIMESTAMPTZ '2025-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 8247", "frDocumentNumber": "2025-01905"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_90_fr_8247;
  END IF;

  IF m_presidential_memorandum_90_fr_8247 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_8247 AND issue_key = 'federal_workforce_cuts') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_8247, 'federal_workforce_cuts', 100, true, 'yea_supports',
         'The memorandum orders ''a freeze on the hiring of Federal civilian employees, to be applied throughout the executive branch'' so that no vacant position may be filled and no new position created, with exceptions including military personnel and immigration enforcement, national security or public safety positions. It directs OMB, with OPM and the U.S. DOGE Service, to submit within 90 days a plan to reduce the size of the federal workforce through efficiency improvements and attrition.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_8247 AND issue_key = 'doge') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_8247, 'doge', 60, false, 'yea_supports',
         'The memorandum directs OMB to prepare the workforce reduction plan ''in consultation with the Director of OPM and the Administrator of the United States DOGE Service (USDS)''.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_90_fr_8247, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-20T00:00:00Z', u,
       'Signed Presidential Memorandum, 90 FR 8247 on 2025-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_90_fr_8247 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum of January 20, 2025 document record, 90 FR 8247',
             us,
             'Signed 2025-01-20 and published 2025-01-28 at 90 FR 8247. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 25. Presidential Memorandum, 90 FR 8753 - The Mexico City Policy
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/03/2025-02176/the-mexico-city-policy';
  us := 'https://www.federalregister.gov/documents/2025/02/03/2025-02176/the-mexico-city-policy';

  SELECT id INTO m_presidential_memorandum_90_fr_8753
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 90 FR 8753'
   LIMIT 1;

  IF m_presidential_memorandum_90_fr_8753 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 8753',
       'The Mexico City Policy',
       'The Mexico City Policy',
       'Signed 2025-01-24 and published at 90 FR 8753 on 2025-02-03. Reinstated the Mexico City Policy and extended it to global health assistance from all departments and agencies, barring U.S. funds for organizations that perform or promote abortion abroad.',
       NULL, TIMESTAMPTZ '2025-01-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 8753", "frDocumentNumber": "2025-02176"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_90_fr_8753;
  END IF;

  IF m_presidential_memorandum_90_fr_8753 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_8753 AND issue_key = 'pro_life') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_8753, 'pro_life', 90, true, 'yea_supports',
         'The memorandum revokes the Presidential Memorandum of January 28, 2021 and reinstates the Presidential Memorandum of January 23, 2017 (The Mexico City Policy). It directs the Secretary of State to extend the reinstated requirements ''to global health assistance furnished by all departments or agencies'' and to ensure taxpayer dollars do not fund organizations that support or manage a program of coercive abortion or involuntary sterilization.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_8753 AND issue_key = 'usaid_foreign_aid') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_8753, 'usaid_foreign_aid', 50, false, 'yea_supports',
         'The memorandum is addressed to the Administrator of USAID among others and extends the policy to global health assistance furnished by all departments or agencies, conditioning foreign aid on not supporting abortion.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_90_fr_8753, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-24T00:00:00Z', u,
       'Signed Presidential Memorandum, 90 FR 8753 on 2025-01-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_90_fr_8753 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum of January 24, 2025 document record, 90 FR 8753',
             us,
             'Signed 2025-01-24 and published 2025-02-03 at 90 FR 8753. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 26. Proclamation 10888 - Guaranteeing the States Protection Against Invasion
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/29/2025-01951/guaranteeing-the-states-protection-against-invasion';
  us := 'https://www.federalregister.gov/documents/2025/01/29/2025-01951/guaranteeing-the-states-protection-against-invasion';

  SELECT id INTO m_proclamation_10888
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10888'
   LIMIT 1;

  IF m_proclamation_10888 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10888',
       'Guaranteeing the States Protection Against Invasion',
       'Guaranteeing the States Protection Against Invasion',
       'Signed 2025-01-20 and published at 90 FR 8333 on 2025-01-29. Declared an invasion at the southern border and suspended entry of aliens engaged in it, directing Homeland Security to repel, repatriate or remove them.',
       NULL, TIMESTAMPTZ '2025-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 8333", "frDocumentNumber": "2025-01951"}'::jsonb)
    RETURNING id INTO m_proclamation_10888;
  END IF;

  IF m_proclamation_10888 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10888 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10888, 'border_security', 100, true, 'yea_supports',
         'The proclamation declares ''that an invasion is ongoing at the southern border''. Section 1 suspends entry of aliens engaged in the invasion, section 4 suspends their physical entry, and section 5 directs the Secretary of Homeland Security to ''take all appropriate action to repel, repatriate, or remove any alien engaged in the invasion''.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10888 AND issue_key = 'asylum_rules') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10888, 'asylum_rules', 80, false, 'yea_supports',
         'Section 2 restricts aliens engaged in the invasion from invoking INA provisions that would permit their continued presence, ''including, but not limited to, section 208 of the INA'' (asylum). Section 3 applies the same restriction to aliens who fail to provide sufficient medical and criminal history information before entering.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10888, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-20T00:00:00Z', u,
       'Signed Proclamation 10888 on 2025-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10888 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10888 document record, 90 FR 8333',
             us,
             'Signed 2025-01-20 and published 2025-01-29 at 90 FR 8333. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 27. Proclamation 10903 - Invocation of the Alien Enemies Act Regarding the Invasion of the United States by Tren de Aragua
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/03/20/2025-04865/invocation-of-the-alien-enemies-act-regarding-the-invasion-of-the-united-states-by-tren-de-aragua';
  us := 'https://www.federalregister.gov/documents/2025/03/20/2025-04865/invocation-of-the-alien-enemies-act-regarding-the-invasion-of-the-united-states-by-tren-de-aragua';

  SELECT id INTO m_proclamation_10903
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10903'
   LIMIT 1;

  IF m_proclamation_10903 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10903',
       'Invocation of the Alien Enemies Act Regarding the Invasion of the United States by Tren de Aragua',
       'Invocation of the Alien Enemies Act Regarding the Invasion of the United States by Tren de Aragua',
       'Signed 2025-03-14 and published at 90 FR 13033 on 2025-03-20. Invoked the Alien Enemies Act against Tren de Aragua members, making Venezuelan members aged 14 or older who are not citizens or permanent residents subject to immediate apprehension, detention and removal.',
       NULL, TIMESTAMPTZ '2025-03-14T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 13033", "frDocumentNumber": "2025-04865"}'::jsonb)
    RETURNING id INTO m_proclamation_10903;
  END IF;

  IF m_proclamation_10903 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10903 AND issue_key = 'deportations') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10903, 'deportations', 90, true, 'yea_supports',
         'Section 1 proclaims that Venezuelan citizens age 14 or older who are members of Tren de Aragua, are within the United States, and are not naturalized or lawful permanent residents ''are liable to be apprehended, restrained, secured, and removed as Alien Enemies''. Section 3 says they are subject to immediate apprehension, detention and removal, and section 4 directs the Attorney General and Homeland Security to carry that out.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10903 AND issue_key = 'immig_fentanyl') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10903, 'immig_fentanyl', 70, false, 'yea_supports',
         'The proclamation describes Tren de Aragua as a designated Foreign Terrorist Organization that commits crimes including drug trafficking and operates with the Cartel de los Soles, and finds it is perpetrating an invasion of the United States.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10903 AND issue_key = 'venezuela_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10903, 'venezuela_policy', 50, false, 'yea_supports',
         'Section 1 finds that Tren de Aragua is undertaking hostile actions ''both directly and at the direction, clandestine or otherwise, of the Maduro regime in Venezuela''.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10903, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-14T00:00:00Z', u,
       'Signed Proclamation 10903 on 2025-03-14. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10903 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-20T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10903 document record, 90 FR 13033',
             us,
             'Signed 2025-03-14 and published 2025-03-20 at 90 FR 13033. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-03-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 28. Proclamation 10949 - Restricting the Entry of Foreign Nationals To Protect the United States From Foreign Terrorists and Other National Security and Public Safety Threats
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/06/10/2025-10669/restricting-the-entry-of-foreign-nationals-to-protect-the-united-states-from-foreign-terrorists-and';
  us := 'https://www.federalregister.gov/documents/2025/06/10/2025-10669/restricting-the-entry-of-foreign-nationals-to-protect-the-united-states-from-foreign-terrorists-and';

  SELECT id INTO m_proclamation_10949
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10949'
   LIMIT 1;

  IF m_proclamation_10949 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10949',
       'Restricting the Entry of Foreign Nationals To Protect the United States From Foreign Terrorists and Other National Security and Public Safety Threats',
       'Restricting the Entry of Foreign Nationals To Protect the United States From Foreign Terrorists and Other National Security and Public Safety Threats',
       'Signed 2025-06-04 and published at 90 FR 24497 on 2025-06-10. Fully suspended entry of nationals of twelve countries and partially suspended entry of nationals of seven more, citing deficient screening and vetting.',
       NULL, TIMESTAMPTZ '2025-06-04T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 24497", "frDocumentNumber": "2025-10669"}'::jsonb)
    RETURNING id INTO m_proclamation_10949;
  END IF;

  IF m_proclamation_10949 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10949 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10949, 'border_security', 80, true, 'yea_supports',
         'Section 2 fully suspends entry of nationals of countries of identified concern as immigrants and nonimmigrants, and section 3 partially suspends entry for nationals of other listed countries, subject to exceptions and waivers in section 5. The proclamation cites deficiencies in screening, vetting and information sharing.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10949 AND issue_key = 'travel_tourism') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10949, 'travel_tourism', 40, false, 'yea_opposes',
         'Sections 2 and 3 suspend entry of nationals of listed countries as immigrants and, fully or for B-1/B-2 visitor and student visas, as nonimmigrants, which restricts travel to the United States from those countries.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10949, 'trump', 'issued', true, TIMESTAMPTZ '2025-06-04T00:00:00Z', u,
       'Signed Proclamation 10949 on 2025-06-04. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10949 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-06-10T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10949 document record, 90 FR 24497',
             us,
             'Signed 2025-06-04 and published 2025-06-10 at 90 FR 24497. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-06-10T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 29. H.R. 131 (119th Congress) - Finish the Arkansas Valley Conduit Act
  -- -----------------------------------------------------------------------------
  u  := 'https://www.congress.gov/bill/119th-congress/house-bill/131';
  us := 'https://www.congress.gov/bill/119th-congress/house-bill/131/all-actions';

  SELECT id INTO m_h_r_131_119th_congress
    FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119
     AND number = 'H.R. 131'
   LIMIT 1;

  IF m_h_r_131_119th_congress IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       introduced_at, status, source_url, source_label, external_ids)
    VALUES
      ('bill', 119, 'house', 'H.R. 131',
       'Finish the Arkansas Valley Conduit Act',
       'Finish the Arkansas Valley Conduit Act',
       'Reduces payments Arkansas River Valley communities owe the Bureau of Reclamation for the Arkansas Valley Conduit by removing interest payments and extending repayment to 100 years.',
       TIMESTAMPTZ '2025-01-03T00:00:00Z', 'vetoed',
       u, 'Congress.gov',
       '{"billType": "hr", "billNumber": "131", "congress": "119", "documentId": "H.R. 131 (119th Congress)"}'::jsonb)
    RETURNING id INTO m_h_r_131_119th_congress;
  END IF;

  IF m_h_r_131_119th_congress IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_131_119th_congress AND issue_key = 'water_storage') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, support_meaning, rationale, source_url)
      VALUES
        (m_h_r_131_119th_congress, 'water_storage', 'yea_supports',
         'The direction recorded here describes the MEASURE, not the action taken against it. H.R. 131 reduces payments that communities in the Arkansas River Valley must pay the Bureau of Reclamation for construction of the Arkansas Valley Conduit, a pipeline delivering water from Pueblo Reservoir, by removing interest payments and extending repayment to a 100-year term. Easing the financing of a water delivery pipeline advances water storage and infrastructure; the record engine inverts a blocking action so the veto itself reads against it.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_131_119th_congress AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, support_meaning, rationale, source_url)
      VALUES
        (m_h_r_131_119th_congress, 'rural_ag', 'yea_supports',
         'The direction recorded here describes the MEASURE. By reducing repayment costs for rural communities served by the conduit, the bill supports rural communities; the record engine inverts a blocking action so the veto itself reads against it.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_h_r_131_119th_congress, 'trump', 'vetoed', false, TIMESTAMPTZ '2025-12-29T00:00:00Z', u,
       'Returned H.R. 131 (119th Congress), Finish the Arkansas Valley Conduit Act, without approval on 2025-12-29. Congress wrote and passed the bill; the decision to block it was the President''s.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_h_r_131_119th_congress AND politician_id = 'trump' AND action_type = 'vetoed'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-01-08T00:00:00Z',
             'The House of Representatives, on the question of passage notwithstanding the objections of the President',
             'Congress.gov — H.R. 131, 119th Congress, legislative action history',
             us,
             'The bill was vetoed by the President on December 29, 2025, and the veto message was printed as House Document 119-119. On January 8, 2026 the House took up passage notwithstanding the President''s objections and did not reach the two-thirds Article I, section 7 requires, failing 248 to 177 with 1 present. The bill therefore did not become law. This states what Congress did with the returned bill and says nothing about any challenge to the veto.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-01-08T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 30. H.R. 504 (119th Congress) - Miccosukee Reserved Area Amendments Act
  -- -----------------------------------------------------------------------------
  u  := 'https://www.congress.gov/bill/119th-congress/house-bill/504';
  us := 'https://www.congress.gov/bill/119th-congress/house-bill/504/all-actions';

  SELECT id INTO m_h_r_504_119th_congress
    FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119
     AND number = 'H.R. 504'
   LIMIT 1;

  IF m_h_r_504_119th_congress IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       introduced_at, status, source_url, source_label, external_ids)
    VALUES
      ('bill', 119, 'house', 'H.R. 504',
       'Miccosukee Reserved Area Amendments Act',
       'Miccosukee Reserved Area Amendments Act',
       'Expands the Miccosukee Reserved Area to include the Osceola Camp in Everglades National Park and directs flood protection for structures there, in consultation with the Miccosukee Tribe.',
       TIMESTAMPTZ '2025-01-16T00:00:00Z', 'vetoed',
       u, 'Congress.gov',
       '{"billType": "hr", "billNumber": "504", "congress": "119", "documentId": "H.R. 504 (119th Congress)"}'::jsonb)
    RETURNING id INTO m_h_r_504_119th_congress;
  END IF;

  IF m_h_r_504_119th_congress IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_504_119th_congress AND issue_key = 'tribal_consultation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, support_meaning, rationale, source_url)
      VALUES
        (m_h_r_504_119th_congress, 'tribal_consultation', 'yea_supports',
         'The direction recorded here describes the MEASURE, not the action taken against it. H.R. 504 amends the Miccosukee Reserved Area Act to expand the Miccosukee Reserved Area to include a portion of Everglades National Park known as Osceola Camp, and directs the Department of the Interior, in consultation with the Miccosukee Tribe of Indians, to protect structures within the Osceola Camp from flooding. Expanding tribal land and protecting tribal structures advances tribal sovereignty and protection of tribal land; the record engine inverts a blocking action so the veto itself reads against it.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_504_119th_congress AND issue_key = 'disaster_resilience') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, support_meaning, rationale, source_url)
      VALUES
        (m_h_r_504_119th_congress, 'disaster_resilience', 'yea_supports',
         'The direction recorded here describes the MEASURE. The bill directs the Interior Department to carry out activities to protect structures within the Osceola Camp from flooding, which advances flood resilience; the record engine inverts a blocking action so the veto itself reads against it.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_h_r_504_119th_congress, 'trump', 'vetoed', false, TIMESTAMPTZ '2025-12-29T00:00:00Z', u,
       'Returned H.R. 504 (119th Congress), Miccosukee Reserved Area Amendments Act, without approval on 2025-12-29. Congress wrote and passed the bill; the decision to block it was the President''s.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_h_r_504_119th_congress AND politician_id = 'trump' AND action_type = 'vetoed'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-01-08T00:00:00Z',
             'The House of Representatives, on the question of passage notwithstanding the objections of the President',
             'Congress.gov — H.R. 504, 119th Congress, legislative action history',
             us,
             'The bill was vetoed by the President on December 29, 2025, and the veto message was printed as House Document 119-120. On January 8, 2026 the House took up passage notwithstanding the President''s objections and did not reach the two-thirds Article I, section 7 requires, failing 236 to 188. The bill therefore did not become law. This states what Congress did with the returned bill and says nothing about any challenge to the veto.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-01-08T00:00:00Z');
    END IF;
  END IF;
END $$;
