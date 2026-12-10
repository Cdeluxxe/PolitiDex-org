-- ─────────────────────────────────────────────────────────────────────────────
-- Voting Record — FY2026 NDAA vehicle fix: H.R. 3838 is the House bill, S. 1071 is the law
-- ─────────────────────────────────────────────────────────────────────────────
-- THE ERROR. Migration 20260721200000 seeded H.R. 3838 (the House's FY2026 NDAA) as
-- 'enacted', and put the final law's facts on it: the $900.6 billion topline, and the
-- House 312-112 / Senate 77-20 / signed-into-law steps. Those belong to S. 1071.
--
-- WHAT THE OFFICIAL RECORD SAYS (read for this fix):
--   H.R. 3838 — introduced 2025-06-09; the House passed it 231-196 on 2025-09-10
--     (House roll 262); received in the Senate 2025-09-30; no later action. It did not
--     become law. https://www.congress.gov/bill/119th-congress/house-bill/3838
--     https://clerk.house.gov/Votes/2025262
--   S. 1071 — the vehicle for the final FY2026 NDAA. The House passed it with an
--     amendment 312-112 on 2025-12-10 (House roll 320); the Senate agreed to the
--     House amendment 77-20 on 2025-12-17 (Senate roll 648); the President signed it
--     2025-12-18 and it became Public Law 119-60. House roll 319 (209-216) was the
--     failed motion to commit. https://www.congress.gov/bill/119th-congress/senate-bill/1071/all-actions
--   Topline: the House Armed Services Committee report on H.R. 3838 recommends a
--     $892.6 billion national-defense total ($882.6 billion within the committee's
--     jurisdiction). The final law authorizes $900.6 billion (committee summary
--     of the final bill). The 3.8% pay raise is in both texts.
--
-- WHAT THIS CHANGES
--   1. H.R. 3838: status -> passed_house; summary rewritten to the House bill; the
--      three actions that described the final law are removed and the House passage
--      action is re-sourced to the Clerk; the provision and mapping text that said
--      $900.6 billion now states the House figure. Its topic mapping and its one roll
--      call (House roll 262) are unchanged.
--   2. S. 1071: gets a measure row in the migrations (the row has existed since the
--      live ingest met House roll 319; this is guarded and does nothing where it
--      exists), its existing topic mapping re-stated so the bill-document generators
--      can see it, a Public Law action timeline, and three key-provision rows that
--      describe the final law.
--   Votes already sit on the right measure (H.R. 3838: roll 262. S. 1071: rolls 319,
--   320, 648), so no vote moves. No mapping weight or direction changes, so no grade
--   changes. The distributional-impact rows on H.R. 3838 are CBO's estimate of the
--   House bill and stay where they are.

DO $$
DECLARE
  m_h integer;   -- H.R. 3838
  m_s integer;   -- S. 1071
  HR_REPORT text := 'https://armedservices.house.gov/uploadedfiles/h.r._3838_fy26_ndaa_as_reported_to_the_house.pdf';
  HR_PASSED text := 'https://armedservices.house.gov/news/documentsingle.aspx?DocumentID=6335';
  HR_ROLL   text := 'https://clerk.house.gov/Votes/2025262';
  LAW_TEXT  text := 'https://armedservices.house.gov/news/documentsingle.aspx?DocumentID=6359';
  LAW_SUM   text := 'https://armedservices.house.gov/uploadedfiles/fy26_conference_summary_final.pdf';
  S_ACTIONS text := 'https://www.congress.gov/bill/119th-congress/senate-bill/1071/all-actions';
  S_HROLL   text := 'https://clerk.house.gov/Votes/2025320';
  S_SROLL   text := 'https://www.senate.gov/legislative/LIS/roll_call_votes/vote1191/vote_119_1_00648.htm';
BEGIN
  -- ═══════════════════════════════════════════════════════════════════════════
  -- 1. H.R. 3838 — the House-passed bill
  -- ═══════════════════════════════════════════════════════════════════════════
  SELECT id INTO m_h FROM vr_measures WHERE number = 'H.R. 3838' AND congress = 119 ORDER BY id LIMIT 1;
  IF m_h IS NOT NULL THEN
    UPDATE vr_measures SET
      status = 'passed_house',
      introduced_at = TIMESTAMPTZ '2025-06-09 00:00:00+00',
      summary = 'The yearly defense-policy bill for fiscal year 2026, in the version the House passed on September 10, 2025, by a vote of 231–196. As reported by the House Armed Services Committee, it follows a $892.6 billion national-defense total, includes a 3.8% pay raise for troops, and changes how the Defense Department buys weapons and services. The Senate received the bill on September 30, 2025, and it had no further action. It did not become law. The final version that did become law moved as S. 1071 (Public Law 119-60), and it was based in part on this bill. (Authorization sets policy and ceilings; the money is provided separately in appropriations.)',
      updated_at = now()
    WHERE id = m_h;

    -- The seeded actions for the House-vs-final-law steps: only the House passage step is
    -- this bill's. The other three (House 312-112, Senate 77-20, signed) are S. 1071's.
    DELETE FROM vr_measure_actions
     WHERE measure_id = m_h AND stage IN ('resolving_differences', 'passed_senate', 'enacted');
    UPDATE vr_measure_actions SET
        action_date = TIMESTAMPTZ '2025-09-10 00:00:00+00',
        text = 'House passed the bill, 231–196 (Roll 262).',
        source_url = HR_ROLL, source_label = 'House Clerk'
     WHERE measure_id = m_h AND stage = 'passed_house';

    -- Provision rows: keep ids (CBO impact rows point at them); restate the topline for
    -- the House bill, and source the two that carry across to the House text.
    UPDATE vr_measure_provisions SET
        label = '$892.6B national-defense topline',
        description = 'The House Armed Services Committee report recommends a $892.6 billion national-defense total for fiscal year 2026, with $882.6 billion of it inside the committee''s own jurisdiction.',
        source_url = HR_REPORT
     WHERE measure_id = m_h AND label = '$900.6B national-defense topline';
    UPDATE vr_measure_provisions SET
        description = 'Funds a 3.8 percent pay raise for military personnel plus quality-of-life measures.',
        source_url = HR_PASSED
     WHERE measure_id = m_h AND label = '3.8% military pay raise';
    UPDATE vr_measure_provisions SET
        description = 'Changes how the Defense Department buys weapons and services, with the aim of faster decisions and less red tape.',
        source_url = HR_PASSED
     WHERE measure_id = m_h AND label = 'Acquisition-process overhaul';

    UPDATE vr_measure_issues SET
        rationale = 'Authorizes a $892.6 billion national-defense total as reported by the House Armed Services Committee — a Yea is tagged as cutting against spending restraint.',
        source_url = HR_REPORT
     WHERE measure_id = m_h AND issue_key = 'national_debt'
       AND rationale LIKE '%900.6 billion%';
  END IF;

  -- ═══════════════════════════════════════════════════════════════════════════
  -- 2. S. 1071 — the FY2026 NDAA that became Public Law 119-60
  -- ═══════════════════════════════════════════════════════════════════════════
  SELECT id INTO m_s FROM vr_measures WHERE number = 'S. 1071' AND congress = 119 ORDER BY id LIMIT 1;
  IF m_s IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary, status, introduced_at, source_url, source_label, external_ids)
    VALUES
      ('bill', 119, 'senate', 'S. 1071', 'National Defense Authorization Act for Fiscal Year 2026', 'FY2026 NDAA',
       'This bill sets forth policies and authorities for FY2026 for Department of Defense (DOD) programs and activities, military construction, and the national security programs of the Department of Energy (DOE). The bill also sets forth policies and authorities for the Department of State, the Coast Guard, and the Intelligence Community (IC).',
       'enacted', TIMESTAMPTZ '2025-03-14 00:00:00+00', 'https://www.congress.gov/bill/119th-congress/senate-bill/1071', 'Congress.gov',
       '{"congressGovId":"s1071-119","publicLaw":"119-60"}')
    RETURNING id INTO m_s;
  END IF;

  -- Its topic mapping, as already stored (migration 20260820000000). Re-stated here so the
  -- generators that read the migrations can see it; ON CONFLICT makes it a no-op in the database.
  INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url) VALUES
      (m_s, 'strong_defense', 80, true, 'yea_supports',
        'The annual defence authorisation: Divisions A through H authorise Department of Defense military activities, military construction, Department of Energy national security programs, personnel strengths and the Intelligence Authorization Act for Fiscal Year 2026. A yea authorises and equips the armed forces. Weighted 80 rather than 100 for the same reason as the FY2027 NDAA (H.R. 8800): the enacted text folds in fourteen separately titled Acts, several unrelated to defence posture, so passage is not a pure defence-posture signal.',
        'https://www.govinfo.gov/content/pkg/BILLS-119s1071enr/html/BILLS-119s1071enr.htm'),
      (m_s, 'immig_fentanyl', 40, false, 'yea_supports',
        'Division H, Title LXXXIII, Subtitle B (Secs. 8311-8314) is the Break Up Suspicious Transactions of Fentanyl Act — the BUST Fentanyl Act — enacted through this vehicle: it amends the Fentanyl Sanctions Act, adds fentanyl-trafficking reporting to the International Narcotics Control Strategy Report, and requires a study and report on fentanyl trafficking originating in the People''s Republic of China. A yea enacts new sanctions authority and reporting aimed at fentanyl traffickers. Weighted 40 on purpose: it is one named subtitle inside an omnibus, and it works through sanctions and reporting rather than a direct enforcement change.',
        'https://www.govinfo.gov/content/pkg/BILLS-119s1071enr/html/BILLS-119s1071enr.htm'),
      (m_s, 'states_federal_power', 25, false, 'yea_supports',
        'Section 512 inserts a new 32 U.S.C. 328a: the chief executive of a State that has declared an emergency due to a disaster may order a member of that State''s National Guard who is serving on Active Guard and Reserve duty to perform State disaster-response duty. A yea hands a governor direct authority over federally paid Guard personnel. Weighted 25 — the lowest mapping in this pass — because the authority is gated on the Secretary of Defense''s consent, is reimbursable by the State, and is capped at 14 days per member per calendar year (extendable by 7 days, or by 46 for a catastrophic incident). It is a real Title 32 shift toward the states, but it is one narrow section of a 312-112 defence authorisation and must not be read as a federalism referendum.',
        'https://www.govinfo.gov/content/pkg/BILLS-119s1071enr/html/BILLS-119s1071enr.htm')
  ON CONFLICT (measure_id, issue_key, support_meaning) DO NOTHING;

  -- Public Law timeline (only stages not already on file for that date).
  INSERT INTO vr_measure_actions (measure_id, stage, chamber, action_date, text, source_url, source_label, sort_order)
  SELECT m_s, v.stage, v.chamber, v.action_date, v.text, v.source_url, v.source_label, v.sort_order
    FROM (VALUES
      ('passed_house',  'house',  TIMESTAMPTZ '2025-12-10 00:00:00+00', 'House passed S. 1071 with an amendment containing the final FY2026 NDAA text, 312–112 (Roll 320).', S_HROLL, 'House Clerk', 30),
      ('passed_senate', 'senate', TIMESTAMPTZ '2025-12-17 00:00:00+00', 'Senate agreed to the House amendment, 77–20 (Roll 648).', S_SROLL, 'U.S. Senate', 40),
      ('enacted',       'joint',  TIMESTAMPTZ '2025-12-18 00:00:00+00', 'Signed by the President. Became Public Law 119-60.', S_ACTIONS, 'Congress.gov', 70)
    ) AS v(stage, chamber, action_date, text, source_url, source_label, sort_order)
   WHERE NOT EXISTS (
     SELECT 1 FROM vr_measure_actions a
      WHERE a.measure_id = m_s AND a.stage = v.stage AND a.action_date::date = v.action_date::date);

  -- Key provisions of the final law (display only; they carry no weight in any grade).
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_s) THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order) VALUES
      (m_s, '$900.6B national-defense topline', 'Authorizes about $900.6 billion for defense programs for fiscal year 2026 (the House-passed bill, H.R. 3838, was at $892.6 billion).', 'strong_defense', 'yea_supports', LAW_SUM, 10),
      (m_s, '3.8% military pay raise', 'Supports a 3.8 percent pay raise for all service members, plus a higher family separation allowance for deployed troops.', 'veterans', 'yea_supports', LAW_SUM, 20),
      (m_s, 'Acquisition-process overhaul', 'Changes how the Defense Department buys weapons and services, which the Armed Services Committees describe as the biggest acquisition reform in a generation.', 'strong_defense', 'yea_supports', LAW_TEXT, 30);
  END IF;
END $$;
