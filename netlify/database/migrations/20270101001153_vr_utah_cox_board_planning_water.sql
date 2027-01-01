-- pack-generation: derived
-- ─────────────────────────────────────────────────────────────────────────────
-- vr_measure_issues / vr_measures / vr_positions — Utah Gov. Spencer Cox
-- Board-Approved Lens: plans and approvals count in full scope
-- ─────────────────────────────────────────────────────────────────────────────
-- Colt, Dec 31 2026: "the beginning/planning is just as important as whats built."
-- A board approval of a project counts for the water the project's filed plans
-- call for, even while a water application is still pending or protested.
--
--   1. Stratos (MIDA, April 24, 2026): filed change application a55167 asks to
--      divert up to 1,712 acre-feet a year, with 986.55 acre-feet a year of
--      depletion at buildout and 11 cooling towers (one per data center
--      cluster), in Hansel Valley, which drains toward the Great Salt Lake.
--      Mapped water and great_salt_lake as yea_opposes. datacenter_water stays
--      unmapped because Cox's stance on it is mixed.
--   2. Creekstone (GOEO Board, April 9, 2026): Delta City's Will Serve Letter
--      (Dec. 7, 2026) agrees to supply Creekstone from the city culinary water
--      system, up to 85 acre-feet a year at full buildout, with Creekstone
--      conveying up to 75 acre-feet of underground water rights to the city.
--      Mapped statewide water as yea_opposes. Not mapped to great_salt_lake:
--      Delta City's wells are in Water Right Area 68, Sevier Desert, in the
--      Sevier River Basin, which drains to Sevier Lake, not the Great Salt Lake.
--   3. Google Milford (UIPA, Dec. 28, 2026, Resolution 2026-55): Utah Code
--      11-58-302 as amended by 2025 S.B. 239 has the governor appoint 3 of the
--      5 voting members. Official records: Abby Osborne appointed by Gov. Cox
--      (Governor's Office, June 1, 2022); Jonathan Freedman reappointed by
--      Gov. Cox (UIPA minutes); Jefferson Moss reappointed by Gov. Cox and his
--      seat moved to a governor appointment, and Lance Soffe took that seat
--      Dec. 1, 2026. Paul Cutler was appointed by the House Speaker and Jerry
--      Stevenson holds the Senate seat. 3 of 5 is a majority, so the whole
--      board approval counts. Draft minutes: all five voted yes.
--      Google's incentive proposal plans low-water use of up to 360 acre-feet
--      a year, so statewide water is mapped yea_opposes. Milford Valley is in
--      Beaver County, outside the Great Salt Lake basin, so great_salt_lake is
--      not mapped. datacenter_water stays unmapped (mixed stance).
--
-- No weight field on mappings; BOARD_APPROVAL_WEIGHT = 0.5 is lens-level.
-- Idempotent via NOT EXISTS / ON CONFLICT.
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. Stratos: water and Great Salt Lake from filed application a55167
DO $$
DECLARE m_id integer;
  u_app text := 'https://www.waterrights.utah.gov/search/?q=a55167';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'MIDA-2026-STRATOS' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'water', false, 'yea_opposes',
        'The MIDA board approved the Stratos plan, and the project''s filed water application a55167 asks to divert up to 1,712 acre-feet a year, with 986.55 acre-feet a year used up at full buildout and 11 cooling towers. The plan calls for new water use even though the application is still pending and protested, which runs against Cox''s stated statewide water conservation priority.',
        u_app);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'great_salt_lake', false, 'yea_opposes',
        'The approved Stratos plan sits in Hansel Valley, which drains toward the Great Salt Lake, and its filed water application a55167 plans up to 1,712 acre-feet a year of diversion and 986.55 acre-feet a year of depletion inside the lake''s basin. That planned water use runs against Cox''s stated commitment to protect the Great Salt Lake.',
        u_app);
    END IF;
  END IF;
END $$;

-- 2. Creekstone: statewide water from Delta City Will Serve Letter
DO $$
DECLARE m_id integer;
  u_letter text := 'https://storage.googleapis.com/proudcity/deltacityut/2026/12/creekstone_delta_will_serve_letter_12.07.2026-8f3c4284.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2026-CREEKSTONE' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'water', false, 'yea_opposes',
        'Delta City''s Will Serve Letter of Dec. 7, 2026 agrees to supply Creekstone''s project from the city culinary water system: up to 37 acre-feet a year in phase one, up to 48 in phase two, and no more than 85 acre-feet a year at full buildout, with Creekstone conveying up to 75 acre-feet of underground water rights to the city. The planned water use runs against Cox''s stated statewide water conservation priority, which applies anywhere in Utah.',
        u_letter);
    END IF;
    -- great_salt_lake is not mapped: Delta City draws underground water in Water
    -- Right Area 68 (Sevier Desert), part of the Sevier River Basin, which drains
    -- to Sevier Lake rather than to the Great Salt Lake.
  END IF;
END $$;

-- 3. UIPA Board · Google Milford business incentive (Beaver County, Dec. 28, 2026)
DO $$
DECLARE m_id integer;
  u_min text := 'https://www.utah.gov/pmn/files/1538443.pdf';
  u_prop text := 'https://www.utah.gov/pmn/files/1535701.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'UIPA-2026-GOOGLE-MILFORD' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'UIPA-2026-GOOGLE-MILFORD',
      'UIPA Board Approval of Resolution 2026-55, Business Incentive for Google (Beaver County)',
      'Google Milford incentive (UIPA Board)',
      'Approves using tax increment for a business incentive to Google for a planned data center campus near Milford in Beaver County. Under Utah Code 11-58-302 as amended in 2025, the governor appoints 3 of the 5 voting UIPA board members, a majority, so the whole board approval counts. The draft minutes record all five voting members voting yes.',
      'approved', u_min, 'Utah Public Notice Website · UIPA Board draft minutes',
      jsonb_build_object(
        'board', 'Utah Inland Port Authority (UIPA)',
        'boardStatute', 'Utah Code 11-58-302 (as amended by 2025 S.B. 239)',
        'governorAppointedMajority', '3 of 5 voting members',
        'boardControl', 'majority',
        'rollCall', 'Paul Cutler yes; Jonathan Freedman yes; Lance Soffe yes; Abby Osborne yes; Jerry Stevenson yes',
        'proposalUrl', u_prop
      ))
    RETURNING id INTO m_id;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_growth', true, 'yea_supports',
      'Approves a tax incentive for Google''s planned data center campus near Milford in Beaver County, backing new data center development; the governor appoints 3 of 5 voting UIPA board members, and all five voted yes on Dec. 28, 2026.',
      u_min);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'enviro_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'enviro_energy', false, 'yea_supports',
      'Backs Google''s planned campus, whose proposal includes a 396 MW power deal with Fervo Energy''s geothermal project, keeping that power in the Milford Valley.',
      u_prop);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', false, 'yea_opposes',
      'Google''s incentive proposal plans low-water use of up to 360 acre-feet a year for the Milford campus. The planned water use counts with the approval even before anything is built, and it runs against Cox''s stated statewide water conservation priority, which applies anywhere in Utah.',
      u_prop);
  END IF;

  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2026-12-28T00:00:00Z', u_min,
    'Approved by the UIPA Board on Dec. 28, 2026, with all five voting members voting yes. The governor appoints 3 of the 5 voting members (Utah Code 11-58-302), a majority, so the whole board approval counts toward Cox''s record.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- 4. Board rule shown on each board entry on the profile.
--    Only this whitelisted boardRule object is sent to the browser.
UPDATE vr_measures
   SET external_ids = COALESCE(external_ids, '{}'::jsonb) || jsonb_build_object('boardRule',
       jsonb_build_object('governor', 'Gov. Cox', 'governorAppointed', 5, 'sittingVoting', 7,
         'vote', 'all 7 voted yes', 'boardApproved', true))
 WHERE chamber = 'executive' AND number = 'MIDA-2026-STRATOS';

UPDATE vr_measures
   SET external_ids = COALESCE(external_ids, '{}'::jsonb) || jsonb_build_object('boardRule',
       jsonb_build_object('governor', 'Gov. Cox', 'governorAppointed', 9, 'sittingVoting', 9,
         'vote', 'the board awarded the tax credit', 'boardApproved', true))
 WHERE chamber = 'executive' AND number = 'GOEO-2026-CREEKSTONE';

UPDATE vr_measures
   SET external_ids = COALESCE(external_ids, '{}'::jsonb) || jsonb_build_object('boardRule',
       jsonb_build_object('governor', 'Gov. Cox', 'governorAppointed', 3, 'sittingVoting', 5,
         'vote', 'all 5 voted yes', 'boardApproved', true))
 WHERE chamber = 'executive' AND number = 'UIPA-2026-GOOGLE-MILFORD';

