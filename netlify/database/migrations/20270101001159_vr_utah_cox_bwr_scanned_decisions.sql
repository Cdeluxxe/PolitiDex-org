-- pack-generation: derived
-- -----------------------------------------------------------------------------
-- vr_measures / vr_measure_issues / vr_positions — Utah Gov. Spencer Cox
-- Board-Approved Lens: scanned Board of Water Resources minutes, Dec. 5, 2023
-- through Aug. 21, 2025.
-- -----------------------------------------------------------------------------
-- Primary sources: image-only Board of Water Resources minutes on utah.gov/pmn,
-- read by OCR and checked against the page images. Corrected readings included
-- here: Jan. 25, 2024 additional $900,000 is RC023 Consolidated Sevier Bridge
-- (Yuba Dam); May 9, 2024 $960,000 authorization is RE476 King Irrigation;
-- Aug. 15, 2024 meter commitments are RM074 Lehi City up to $3,643,000 and
-- RM093 Bloomington Water Company up to $365,000; Aug. 21, 2025 RE495 and
-- RE496 commitment motions passed 3 to 2; May 9, 2024 $1,840,000 dam safety
-- grant is RC067 Twin Creeks (Jones Dam); Aug. 15, 2024 $488,000 is RC068
-- Twin Creeks (Lindsay DS); Oct. 10, 2024 additional $352,000 is RC067;
-- Mar. 19, 2025 additional $256,000 is RC068; June 26, 2025 $1,200,000 is
-- RC070 Kolob Dam; Dec. 11, 2024 RE490 Clinton City is the second motion only.
--
-- Majority rule: by the Oct. 11, 2023 confirmation every Board of Water
-- Resources seat was a Cox appointment or reappointment, so each passed
-- approval below counts in full, including split votes. On Dec. 5, 2023 Brian
-- Steed was excused and not yet sworn in, so that meeting had 8 sitting voting
-- members, all Cox appointees.
--
-- Basin rule: statewide water applies anywhere in Utah. great_salt_lake is
-- mapped only for projects inside the Great Salt Lake Basin. The Sept. 12, 2024
-- combined conservation grant for Herriman, South Jordan, and Washington County
-- Water Conservancy District spans both sides of that line, so it is mapped to
-- water only.
--
-- Skipped, with reasons:
-- * Minutes approvals at each meeting: procedural, no funding decision.
-- * Dec. 5, 2023 election of 2024 officers, and Jan. 30, 2025 election of 2025
--   officers: procedural.
-- * Dec. 5, 2023 Great Salt Lake public trust lawsuit intervention: the Board
--   voted to intervene to protect its own loan interests. That is not a clear
--   direction on great_salt_lake or water.
-- * Jan. 25, 2024 sale of Board properties on the open market: a property sale,
--   not a water-project approval.
-- * Withdrawals, which remove projects from consideration rather than fund them:
--   Jan. 25, 2024 RE453, RE316 and RE369; June 20, 2024 the secondary-meter
--   withdrawals including RM010, RM025, RM027 and the rest of that list;
--   Aug. 15, 2024 RL587 and RM099; Dec. 11, 2024 RE365; Jan. 30, 2025 RM008.
-- * Mar. 20, 2024 secondary-meter ARPA acceptance deadline of May 17, 2024:
--   procedural deadline.
-- * Mar. 20, 2024 RE296 East Millcreek Water Company repayment amendment:
--   changes how a remaining $16,000 balance is repaid, with no new funds.
-- * June 20, 2024 RL582 Payson City: allows remaining project funds to be used
--   for shutoff valves, with no new funds.
-- * June 28, 2024 special meeting: set a fourth application period and an
--   eligibility rule. Procedural.
-- * Aug. 15, 2024 RM100 Saratoga Springs change of scope: lets an existing
--   $2,000,000 grant be used for the new scope, with no new funds.
-- * Aug. 15, 2024 Bureau of Reclamation contract amendment for one year: no
--   additional funds.
-- * Dec. 11, 2024 RE490 Clinton City first motion, 20-year term: the chair ruled
--   that the motion did not pass. Only the second motion is recorded.
-- * Dec. 11, 2024 payment deferrals for RE309, RE362, and RE377/RE420/RE435:
--   defer existing payments, with no new funds.
-- * Aug. 21, 2025 fifth application period: procedural.
-- * Aug. 21, 2025 Stantec and Bureau of Reclamation contract amendments: no
--   additional funds.
-- * Aug. 21, 2025 Green River Block third-party contract: approved as to form
--   for payment of Bureau of Reclamation fees, a contract-form action rather
--   than a project funding approval.
-- * New applications listed for information only, with no vote.
--
-- Idempotent via NOT EXISTS / ON CONFLICT.
-- -----------------------------------------------------------------------------

-- BWR-2023-12-RE472 (2023-12-05) · Davis & Weber Counties Canal Company (Davis County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1125017.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2023-12-RE472' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2023-12-RE472',
      'Board of Water Resources Approval: Davis & Weber Counties Canal Company (Davis County)',
      'Davis & Weber Counties Canal Company water funding (Board of Water Resources)',
      'Authorized 85% of the project cost, up to $999,000, at 0% interest over 20 years, to replace the aging penstock with a new pipeline and improve the Davis and Weber Canal. Approved by Utah''s Board of Water Resources (8 of 8 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '8 of 8 voting members',
        'county', 'Davis County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 8,
          'governorAppointed', 8,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized 85% of the project cost, up to $999,000, at 0% interest over 20 years, to replace the aging penstock with a new pipeline and improve the Davis and Weber Canal.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Davis County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2023-12-05T00:00:00Z', u,
    'Approved by the Board of Water Resources (8 of 8 voting members Cox appointees) on 2023-12-05. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2023-12-RE474 (2023-12-05) · Davis & Weber Counties Canal Company (Davis County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1125017.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2023-12-RE474' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2023-12-RE474',
      'Board of Water Resources Approval: Davis & Weber Counties Canal Company (Davis County)',
      'Davis & Weber Counties Canal Company water funding (Board of Water Resources)',
      'Authorized 52.9% of the project cost, up to $2,380,000, at 2.1% interest over 30 years, to enclose about 980 feet of the Davis and Weber Canal and replace about 1,420 feet of old pipe. Approved by Utah''s Board of Water Resources (8 of 8 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '8 of 8 voting members',
        'county', 'Davis County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 8,
          'governorAppointed', 8,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized 52.9% of the project cost, up to $2,380,000, at 2.1% interest over 30 years, to enclose about 980 feet of the Davis and Weber Canal and replace about 1,420 feet of old pipe.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Davis County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2023-12-05T00:00:00Z', u,
    'Approved by the Board of Water Resources (8 of 8 voting members Cox appointees) on 2023-12-05. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2023-12-RM074 (2023-12-05) · Lehi City (Utah County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1125017.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2023-12-RM074' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2023-12-RM074',
      'Board of Water Resources Approval: Lehi City (Utah County)',
      'Lehi City water funding (Board of Water Resources)',
      'Authorized 25.5% of the project cost, up to $2,267,000, as a loan at 1% interest over 15 years, for Lehi City secondary water meters. Approved by Utah''s Board of Water Resources (8 of 8 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '8 of 8 voting members',
        'county', 'Utah County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 8,
          'governorAppointed', 8,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized 25.5% of the project cost, up to $2,267,000, as a loan at 1% interest over 15 years, for Lehi City secondary water meters.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Utah County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2023-12-05T00:00:00Z', u,
    'Approved by the Board of Water Resources (8 of 8 voting members Cox appointees) on 2023-12-05. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2023-12-RM116 (2023-12-05) · Bountiful Irrigation District (Davis County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1125017.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2023-12-RM116' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2023-12-RM116',
      'Board of Water Resources Approval: Bountiful Irrigation District (Davis County)',
      'Bountiful Irrigation District water funding (Board of Water Resources)',
      'Authorized 25.5% of the project cost, up to $2,692,000, as a loan at 1% interest over 15 years, for Bountiful Irrigation District secondary water meters. Approved by Utah''s Board of Water Resources (8 of 8 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '8 of 8 voting members',
        'county', 'Davis County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 8,
          'governorAppointed', 8,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized 25.5% of the project cost, up to $2,692,000, as a loan at 1% interest over 15 years, for Bountiful Irrigation District secondary water meters.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Davis County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2023-12-05T00:00:00Z', u,
    'Approved by the Board of Water Resources (8 of 8 voting members Cox appointees) on 2023-12-05. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2023-12-RL590 (2023-12-05) · Metropolitan Water District of Salt Lake & Sandy (Salt Lake County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1125017.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2023-12-RL590' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2023-12-RL590',
      'Board of Water Resources Approval: Metropolitan Water District of Salt Lake & Sandy (Salt Lake County)',
      'Metropolitan Water District of Salt Lake & Sandy water funding (Board of Water Resources)',
      'Authorized an interest-rate buydown on $22,000,000 of bonded indebtedness, returned at 1% interest over 25 years, for the Metropolitan Water District of Salt Lake and Sandy culinary water system. Approved by Utah''s Board of Water Resources (8 of 8 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '8 of 8 voting members',
        'county', 'Salt Lake County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 8,
          'governorAppointed', 8,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized an interest-rate buydown on $22,000,000 of bonded indebtedness, returned at 1% interest over 25 years, for the Metropolitan Water District of Salt Lake and Sandy culinary water system.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Salt Lake County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2023-12-05T00:00:00Z', u,
    'Approved by the Board of Water Resources (8 of 8 voting members Cox appointees) on 2023-12-05. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2023-12-RL591 (2023-12-05) · Hurricane City (Washington County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1125017.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2023-12-RL591' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2023-12-RL591',
      'Board of Water Resources Approval: Hurricane City (Washington County)',
      'Hurricane City water funding (Board of Water Resources)',
      'Authorized 40.5% of the project cost, up to $12,665,000, at 0% interest over 25 years, for Hurricane City culinary and secondary pipeline and settling-pond improvements. Approved by Utah''s Board of Water Resources (8 of 8 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '8 of 8 voting members',
        'county', 'Washington County',
        'greatSaltLakeBasin', false,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 8,
          'governorAppointed', 8,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized 40.5% of the project cost, up to $12,665,000, at 0% interest over 25 years, for Hurricane City culinary and secondary pipeline and settling-pond improvements.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2023-12-05T00:00:00Z', u,
    'Approved by the Board of Water Resources (8 of 8 voting members Cox appointees) on 2023-12-05. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2023-12-RM086 (2023-12-05) · Morgan Secondary Water Association (Morgan County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1125017.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2023-12-RM086' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2023-12-RM086',
      'Board of Water Resources Approval: Morgan Secondary Water Association (Morgan County)',
      'Morgan Secondary Water Association water funding (Board of Water Resources)',
      'Committed 25.5% of the project cost, up to $640,000, at 1% interest over 15 years, to install 840 secondary meters for Morgan Secondary Water Association. Approved by Utah''s Board of Water Resources (8 of 8 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '8 of 8 voting members',
        'county', 'Morgan County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 8,
          'governorAppointed', 8,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 25.5% of the project cost, up to $640,000, at 1% interest over 15 years, to install 840 secondary meters for Morgan Secondary Water Association.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Morgan County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2023-12-05T00:00:00Z', u,
    'Approved by the Board of Water Resources (8 of 8 voting members Cox appointees) on 2023-12-05. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2023-12-RE470 (2023-12-05) · Eden Water Works (Weber County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1125017.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2023-12-RE470' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2023-12-RE470',
      'Board of Water Resources Approval: Eden Water Works (Weber County)',
      'Eden Water Works water funding (Board of Water Resources)',
      'Committed an additional $425,000, bringing the Board share to 85% of the project cost, up to $2,125,000, for the Eden Water Works PVC transmission pipeline after bids came in higher than expected. Approved by Utah''s Board of Water Resources (8 of 8 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '8 of 8 voting members',
        'county', 'Weber County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 8,
          'governorAppointed', 8,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed an additional $425,000, bringing the Board share to 85% of the project cost, up to $2,125,000, for the Eden Water Works PVC transmission pipeline after bids came in higher than expected.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Weber County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2023-12-05T00:00:00Z', u,
    'Approved by the Board of Water Resources (8 of 8 voting members Cox appointees) on 2023-12-05. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2023-12-RE468 (2023-12-05) · Liberty Pipeline Company (Weber County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1125017.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2023-12-RE468' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2023-12-RE468',
      'Board of Water Resources Approval: Liberty Pipeline Company (Weber County)',
      'Liberty Pipeline Company water funding (Board of Water Resources)',
      'Reauthorized 27.2% of the project cost, up to $1,000,000, at 0% interest over 20 years, for a reduced-scope Liberty Pipeline booster pump station and transmission pipeline. Approved by Utah''s Board of Water Resources (8 of 8 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '8 of 8 voting members',
        'county', 'Weber County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 8,
          'governorAppointed', 8,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Reauthorized 27.2% of the project cost, up to $1,000,000, at 0% interest over 20 years, for a reduced-scope Liberty Pipeline booster pump station and transmission pipeline.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Weber County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2023-12-05T00:00:00Z', u,
    'Approved by the Board of Water Resources (8 of 8 voting members Cox appointees) on 2023-12-05. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2023-12-RM103 (2023-12-05) · Grantsville Irrigation Company (Tooele County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1125017.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2023-12-RM103' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2023-12-RM103',
      'Board of Water Resources Approval: Grantsville Irrigation Company (Tooele County)',
      'Grantsville Irrigation Company water funding (Board of Water Resources)',
      'Reauthorized and committed $2,000,000 as a water conservation grant, including the scope change to meters and the North Willow Creek diversion and inlet channel. Approved by Utah''s Board of Water Resources (8 of 8 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '8 of 8 voting members',
        'county', 'Tooele County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 8,
          'governorAppointed', 8,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Reauthorized and committed $2,000,000 as a water conservation grant, including the scope change to meters and the North Willow Creek diversion and inlet channel.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Tooele County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2023-12-05T00:00:00Z', u,
    'Approved by the Board of Water Resources (8 of 8 voting members Cox appointees) on 2023-12-05. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-01-RE475 (2024-01-25) · Hyrum Blacksmith Fork Irrigation Company (Cache County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1124989.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-01-RE475' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-01-RE475',
      'Board of Water Resources Approval: Hyrum Blacksmith Fork Irrigation Company (Cache County)',
      'Hyrum Blacksmith Fork Irrigation Company water funding (Board of Water Resources)',
      'Authorized 49.6% of the project cost, up to $228,000, at 0% interest over 15 years, to replace sections of unlined canal with pipe and install a new diversion structure. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Cache County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized 49.6% of the project cost, up to $228,000, at 0% interest over 15 years, to replace sections of unlined canal with pipe and install a new diversion structure.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Cache County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-01-25T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-01-25. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-01-RE468 (2024-01-25) · Liberty Pipeline Company (Weber County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1124989.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-01-RE468' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-01-RE468',
      'Board of Water Resources Approval: Liberty Pipeline Company (Weber County)',
      'Liberty Pipeline Company water funding (Board of Water Resources)',
      'Committed 27.2% of the project cost, up to $1,000,000, at 0% interest over 20 years, for the Liberty Pipeline booster pump station and about 2 miles of transmission pipeline. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Weber County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 27.2% of the project cost, up to $1,000,000, at 0% interest over 20 years, for the Liberty Pipeline booster pump station and about 2 miles of transmission pipeline.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Weber County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-01-25T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-01-25. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-01-RC023 (2024-01-25) · Consolidated Sevier Bridge Reservoir Company (Juab County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1124989.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-01-RC023' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-01-RC023',
      'Board of Water Resources Approval: Consolidated Sevier Bridge Reservoir Company (Juab County)',
      'Consolidated Sevier Bridge Reservoir Company water funding (Board of Water Resources)',
      'Committed an additional $900,000 in dam safety grant funds, bringing the Board share to 90% of the project cost, up to $24,300,000, for the Sevier Bridge Dam, commonly known as Yuba Dam. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Juab County',
        'greatSaltLakeBasin', false,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed an additional $900,000 in dam safety grant funds, bringing the Board share to 90% of the project cost, up to $24,300,000, for the Sevier Bridge Dam, commonly known as Yuba Dam.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water_storage') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water_storage', false, 'yea_supports',
      'Committed an additional $900,000 in dam safety grant funds, bringing the Board share to 90% of the project cost, up to $24,300,000, for the Sevier Bridge Dam, commonly known as Yuba Dam.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-01-25T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-01-25. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-03-RE480 (2024-03-20) · West Cache Irrigation Company (Cache County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1125013.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-03-RE480' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-03-RE480',
      'Board of Water Resources Approval: West Cache Irrigation Company (Cache County)',
      'West Cache Irrigation Company water funding (Board of Water Resources)',
      'Authorized 85% of the project cost, up to $425,000, at 0% interest over 20 years, to clear landslide debris from the main canal and improve the access road. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Cache County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized 85% of the project cost, up to $425,000, at 0% interest over 20 years, to clear landslide debris from the main canal and improve the access road.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Cache County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-03-20T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-03-20. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-03-RL590 (2024-03-20) · Metropolitan Water District of Salt Lake & Sandy (Salt Lake County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1125013.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-03-RL590' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-03-RL590',
      'Board of Water Resources Approval: Metropolitan Water District of Salt Lake & Sandy (Salt Lake County)',
      'Metropolitan Water District of Salt Lake & Sandy water funding (Board of Water Resources)',
      'Committed funds for an interest-rate buydown on $22,000,000 of bonded indebtedness, returned at 1% interest over 25 years, for the Metropolitan Water District of Salt Lake and Sandy. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Salt Lake County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed funds for an interest-rate buydown on $22,000,000 of bonded indebtedness, returned at 1% interest over 25 years, for the Metropolitan Water District of Salt Lake and Sandy.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Salt Lake County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-03-20T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-03-20. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-03-RM110 (2024-03-20) · Syracuse City (Davis County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1125013.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-03-RM110' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-03-RM110',
      'Board of Water Resources Approval: Syracuse City (Davis County)',
      'Syracuse City water funding (Board of Water Resources)',
      'Committed 25.5% of the project cost, up to $4,182,000, at 1% interest over 15 years, for Syracuse City secondary water meters. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Davis County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 25.5% of the project cost, up to $4,182,000, at 1% interest over 15 years, for Syracuse City secondary water meters.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Davis County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-03-20T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-03-20. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-03-RE479 (2024-03-20) · Lehi City (Utah County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1125013.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-03-RE479' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-03-RE479',
      'Board of Water Resources Approval: Lehi City (Utah County)',
      'Lehi City water funding (Board of Water Resources)',
      'Authorized and committed 26.4% of the project cost, up to $3,776,500, as a small system secondary meter grant for Lehi City. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Utah County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized and committed 26.4% of the project cost, up to $3,776,500, as a small system secondary meter grant for Lehi City.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Utah County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-03-20T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-03-20. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-03-RM074 (2024-03-20) · Lehi City (Utah County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1125013.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-03-RM074' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-03-RM074',
      'Board of Water Resources Approval: Lehi City (Utah County)',
      'Lehi City water funding (Board of Water Resources)',
      'Authorized an additional $1,376,000 in loan funds, for a total of 25.5% of the project cost, up to $3,643,000, at 1% interest over 15 years, for Lehi City secondary water meters. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Utah County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized an additional $1,376,000 in loan funds, for a total of 25.5% of the project cost, up to $3,643,000, at 1% interest over 15 years, for Lehi City secondary water meters.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Utah County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-03-20T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-03-20. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-05-RE476 (2024-05-09) · King Irrigation Company (Cache County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1139695.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-05-RE476' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-05-RE476',
      'Board of Water Resources Approval: King Irrigation Company (Cache County)',
      'King Irrigation Company water funding (Board of Water Resources)',
      'Authorized 28.4% of the project cost, up to $960,000, at 0% interest over about 18 years, to replace unlined canals with pressurized pipe for King Irrigation Company. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Cache County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized 28.4% of the project cost, up to $960,000, at 0% interest over about 18 years, to replace unlined canals with pressurized pipe for King Irrigation Company.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Cache County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-05-09T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-05-09. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-05-RE478 (2024-05-09) · Wellsville-Mendon Conservancy District (Cache County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1139695.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-05-RE478' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-05-RE478',
      'Board of Water Resources Approval: Wellsville-Mendon Conservancy District (Cache County)',
      'Wellsville-Mendon Conservancy District water funding (Board of Water Resources)',
      'Authorized 44.4% of the project cost, up to $1,393,000, at 1.38% interest over 15 years, to close and pressurize 3.3 miles of upper canal. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Cache County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized 44.4% of the project cost, up to $1,393,000, at 1.38% interest over 15 years, to close and pressurize 3.3 miles of upper canal.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Cache County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-05-09T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-05-09. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-05-RC067 (2024-05-09) · Twin Creeks Special Service District (Jones Dam) (Wasatch County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1139695.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-05-RC067' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-05-RC067',
      'Board of Water Resources Approval: Twin Creeks Special Service District (Jones Dam) (Wasatch County)',
      'Twin Creeks Special Service District (Jones Dam) water funding (Board of Water Resources)',
      'Committed 80% of the project cost, up to $1,840,000, as a dam safety grant to correct Jones Dam deficiencies. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Wasatch County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 80% of the project cost, up to $1,840,000, as a dam safety grant to correct Jones Dam deficiencies.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water_storage') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water_storage', false, 'yea_supports',
      'Committed 80% of the project cost, up to $1,840,000, as a dam safety grant to correct Jones Dam deficiencies.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Wasatch County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-05-09T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-05-09. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-06-RE481 (2024-06-20) · Peterson Pipeline Association (Morgan County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1162585.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-06-RE481' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-06-RE481',
      'Board of Water Resources Approval: Peterson Pipeline Association (Morgan County)',
      'Peterson Pipeline Association water funding (Board of Water Resources)',
      'Authorized 85% of the project cost, up to $882,000, at 0% interest over 25 years, for Peterson Pipeline Association. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Morgan County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized 85% of the project cost, up to $882,000, at 0% interest over 25 years, for Peterson Pipeline Association.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Morgan County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-06-20T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-06-20. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-06-RE483 (2024-06-20) · Davis & Weber Counties Canal Company (Davis County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1162585.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-06-RE483' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-06-RE483',
      'Board of Water Resources Approval: Davis & Weber Counties Canal Company (Davis County)',
      'Davis & Weber Counties Canal Company water funding (Board of Water Resources)',
      'Authorized 42.5% of the project cost, up to $3,200,000, at 1.95% interest over 30 years, for the Davis and Weber Counties Canal Company MIDA Canal project. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Davis County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized 42.5% of the project cost, up to $3,200,000, at 1.95% interest over 30 years, for the Davis and Weber Counties Canal Company MIDA Canal project.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Davis County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-06-20T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-06-20. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-06-RM056 (2024-06-20) · Centerville Deuel Creek Irrigation Company (Davis County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1162585.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-06-RM056' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-06-RM056',
      'Board of Water Resources Approval: Centerville Deuel Creek Irrigation Company (Davis County)',
      'Centerville Deuel Creek Irrigation Company water funding (Board of Water Resources)',
      'Committed 25.5% of the project cost, up to $2,199,000, at 1% interest over 15 years, as a secondary meter loan for Centerville Deuel Creek Irrigation Company. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Davis County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 25.5% of the project cost, up to $2,199,000, at 1% interest over 15 years, as a secondary meter loan for Centerville Deuel Creek Irrigation Company.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Davis County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-06-20T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-06-20. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-06-RE480 (2024-06-20) · West Cache Irrigation Company (Cache County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1162585.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-06-RE480' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-06-RE480',
      'Board of Water Resources Approval: West Cache Irrigation Company (Cache County)',
      'West Cache Irrigation Company water funding (Board of Water Resources)',
      'Committed 85% of the project cost, up to $425,000, at 0% interest over 20 years, for West Cache Irrigation Company canal repairs. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Cache County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 85% of the project cost, up to $425,000, at 0% interest over 20 years, for West Cache Irrigation Company canal repairs.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Cache County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-06-20T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-06-20. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-06-RM115 (2024-06-20) · Davis & Weber Counties Canal Company (Davis County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1162585.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-06-RM115' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-06-RM115',
      'Board of Water Resources Approval: Davis & Weber Counties Canal Company (Davis County)',
      'Davis & Weber Counties Canal Company water funding (Board of Water Resources)',
      'Committed 25.5% of the project cost, up to $1,869,000, at 1% interest over 15 years, as a secondary meter loan for Davis and Weber Counties Canal Company. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Davis County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 25.5% of the project cost, up to $1,869,000, at 1% interest over 15 years, as a secondary meter loan for Davis and Weber Counties Canal Company.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Davis County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-06-20T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-06-20. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-06-RM092 (2024-06-20) · Monroe City (Sevier County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1162585.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-06-RM092' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-06-RM092',
      'Board of Water Resources Approval: Monroe City (Sevier County)',
      'Monroe City water funding (Board of Water Resources)',
      'Committed 26.5% of the project cost, up to $780,000, as a loan at 1% interest over 15 years, for Monroe City secondary water meters. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Sevier County',
        'greatSaltLakeBasin', false,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 26.5% of the project cost, up to $780,000, as a loan at 1% interest over 15 years, for Monroe City secondary water meters.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-06-20T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-06-20. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-06-RE484 (2024-06-20) · Haights Creek Irrigation Company (Davis County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1162585.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-06-RE484' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-06-RE484',
      'Board of Water Resources Approval: Haights Creek Irrigation Company (Davis County)',
      'Haights Creek Irrigation Company water funding (Board of Water Resources)',
      'Authorized and committed 21.5% of the project cost, up to $2,220,000, as a small system secondary meter grant for Haights Creek Irrigation Company. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Davis County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized and committed 21.5% of the project cost, up to $2,220,000, as a small system secondary meter grant for Haights Creek Irrigation Company.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Davis County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-06-20T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-06-20. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-06-RM012 (2024-06-20) · Haights Creek Irrigation Company (Davis County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1162585.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-06-RM012' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-06-RM012',
      'Board of Water Resources Approval: Haights Creek Irrigation Company (Davis County)',
      'Haights Creek Irrigation Company water funding (Board of Water Resources)',
      'Committed an additional $808,000, bringing the Board share to 25.5% of the project cost, up to $2,630,000, at 1% interest over 15 years, for Haights Creek Irrigation Company meters. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Davis County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed an additional $808,000, bringing the Board share to 25.5% of the project cost, up to $2,630,000, at 1% interest over 15 years, for Haights Creek Irrigation Company meters.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Davis County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-06-20T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-06-20. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-06-RE450 (2024-06-20) · Draper Irrigation Company (Salt Lake County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1162585.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-06-RE450' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-06-RE450',
      'Board of Water Resources Approval: Draper Irrigation Company (Salt Lake County)',
      'Draper Irrigation Company water funding (Board of Water Resources)',
      'Committed an additional $3,655,000, bringing the Board share to 72.8% of Phase 1 costs, up to $10,090,000, at 1% interest over 25 years, for Draper Irrigation Company. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: seven voted in favor, Brian Steed voted no.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Salt Lake County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'seven voted in favor, Brian Steed voted no',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed an additional $3,655,000, bringing the Board share to 72.8% of Phase 1 costs, up to $10,090,000, at 1% interest over 25 years, for Draper Irrigation Company.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Salt Lake County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-06-20T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-06-20. Vote: seven voted in favor, Brian Steed voted no.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-06-RM008 (2024-06-20) · Hyrum City (Cache County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1162585.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-06-RM008' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-06-RM008',
      'Board of Water Resources Approval: Hyrum City (Cache County)',
      'Hyrum City water funding (Board of Water Resources)',
      'Allowed Hyrum City to convert part of its ARPA grant to line and pipe about 4,900 feet of open canal, with the Board providing 70% of the project cost, up to $1,801,000, and the remaining $3,199,000 returned to the Board. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Cache County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Allowed Hyrum City to convert part of its ARPA grant to line and pipe about 4,900 feet of open canal, with the Board providing 70% of the project cost, up to $1,801,000, and the remaining $3,199,000 returned to the Board.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Cache County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-06-20T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-06-20. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-06-RM024 (2024-06-20) · Johnson Park Pipeline Company (Cache County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1162585.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-06-RM024' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-06-RM024',
      'Board of Water Resources Approval: Johnson Park Pipeline Company (Cache County)',
      'Johnson Park Pipeline Company water funding (Board of Water Resources)',
      'Allowed Johnson Park Pipeline Company to convert ARPA grant funds to install about 4,700 feet of pipeline and committed 70% of the eligible costs, up to $114,800. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Cache County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Allowed Johnson Park Pipeline Company to convert ARPA grant funds to install about 4,700 feet of pipeline and committed 70% of the eligible costs, up to $114,800.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Cache County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-06-20T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-06-20. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-06-RM064 (2024-06-20) · Paradise Irrigation & Reservoir Company (Cache County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1162585.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-06-RM064' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-06-RM064',
      'Board of Water Resources Approval: Paradise Irrigation & Reservoir Company (Cache County)',
      'Paradise Irrigation & Reservoir Company water funding (Board of Water Resources)',
      'Reauthorized 70% of the project cost, up to $105,350, for Paradise Irrigation and Reservoir Company, with the remaining $1,802,650 returned to the Board. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Cache County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Reauthorized 70% of the project cost, up to $105,350, for Paradise Irrigation and Reservoir Company, with the remaining $1,802,650 returned to the Board.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water_storage') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water_storage', false, 'yea_supports',
      'Reauthorized 70% of the project cost, up to $105,350, for Paradise Irrigation and Reservoir Company, with the remaining $1,802,650 returned to the Board.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Cache County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-06-20T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-06-20. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-08-RL593 (2024-08-15) · Heber City (Wasatch County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1191577.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-08-RL593' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-08-RL593',
      'Board of Water Resources Approval: Heber City (Wasatch County)',
      'Heber City water funding (Board of Water Resources)',
      'Authorized 85% of the project cost, up to $3,032,000, at 0% interest over 25 years, for Heber City drinking water improvements. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Wasatch County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized 85% of the project cost, up to $3,032,000, at 0% interest over 25 years, for Heber City drinking water improvements.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Wasatch County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-08-15T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-08-15. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-08-RC068 (2024-08-15) · Twin Creeks Special Service District (Lindsay DS) (Wasatch County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1191577.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-08-RC068' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-08-RC068',
      'Board of Water Resources Approval: Twin Creeks Special Service District (Lindsay DS) (Wasatch County)',
      'Twin Creeks Special Service District (Lindsay DS) water funding (Board of Water Resources)',
      'Committed 80% of the project cost, up to $488,000, as a dam safety grant for the Twin Creeks Lindsay dam safety project. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Wasatch County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 80% of the project cost, up to $488,000, as a dam safety grant for the Twin Creeks Lindsay dam safety project.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water_storage') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water_storage', false, 'yea_supports',
      'Committed 80% of the project cost, up to $488,000, as a dam safety grant for the Twin Creeks Lindsay dam safety project.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Wasatch County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-08-15T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-08-15. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-08-RE474 (2024-08-15) · Davis & Weber Counties Canal Company (Davis County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1191577.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-08-RE474' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-08-RE474',
      'Board of Water Resources Approval: Davis & Weber Counties Canal Company (Davis County)',
      'Davis & Weber Counties Canal Company water funding (Board of Water Resources)',
      'Committed 52.9% of the project cost, up to $2,380,000, at 2.1% interest over 30 years, to enclose part of the Davis and Weber Canal and replace old pipe. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Davis County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 52.9% of the project cost, up to $2,380,000, at 2.1% interest over 30 years, to enclose part of the Davis and Weber Canal and replace old pipe.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Davis County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-08-15T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-08-15. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-08-RE476 (2024-08-15) · King Irrigation Company (Cache County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1191577.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-08-RE476' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-08-RE476',
      'Board of Water Resources Approval: King Irrigation Company (Cache County)',
      'King Irrigation Company water funding (Board of Water Resources)',
      'Committed 28.4% of the project cost, up to $960,000, at 0% interest over 25 years, for King Irrigation Company pressurized pipe. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Cache County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 28.4% of the project cost, up to $960,000, at 0% interest over 25 years, for King Irrigation Company pressurized pipe.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Cache County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-08-15T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-08-15. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-08-RM074 (2024-08-15) · Lehi City (Utah County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1191577.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-08-RM074' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-08-RM074',
      'Board of Water Resources Approval: Lehi City (Utah County)',
      'Lehi City water funding (Board of Water Resources)',
      'Committed 25.5% of the project cost, up to $3,643,000, at 1% interest over 15 years, for Lehi City secondary water meters. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Utah County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 25.5% of the project cost, up to $3,643,000, at 1% interest over 15 years, for Lehi City secondary water meters.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Utah County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-08-15T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-08-15. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-08-RM093 (2024-08-15) · Bloomington Water Company (Washington County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1191577.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-08-RM093' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-08-RM093',
      'Board of Water Resources Approval: Bloomington Water Company (Washington County)',
      'Bloomington Water Company water funding (Board of Water Resources)',
      'Committed 25.5% of the project cost, up to $365,000, at 1% interest over 15 years, for Bloomington Water Company secondary water meters. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Washington County',
        'greatSaltLakeBasin', false,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 25.5% of the project cost, up to $365,000, at 1% interest over 15 years, for Bloomington Water Company secondary water meters.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-08-15T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-08-15. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-09-RM064 (2024-09-12) · Paradise Irrigation Company (Cache County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1191571.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-09-RM064' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-09-RM064',
      'Board of Water Resources Approval: Paradise Irrigation Company (Cache County)',
      'Paradise Irrigation Company water funding (Board of Water Resources)',
      'Committed 70% of the project cost, up to $105,350, as an ARPA grant for Paradise Irrigation Company. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Cache County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 70% of the project cost, up to $105,350, as an ARPA grant for Paradise Irrigation Company.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Cache County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-09-12T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-09-12. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-09-RM117-GRANT (2024-09-12) · Lehi City (Utah County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1191571.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-09-RM117-GRANT' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-09-RM117-GRANT',
      'Board of Water Resources Approval: Lehi City (Utah County)',
      'Lehi City water funding (Board of Water Resources)',
      'Authorized and committed 65% of the project cost, up to $3,692,000, as a secondary meter grant for Lehi City. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Utah County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized and committed 65% of the project cost, up to $3,692,000, as a secondary meter grant for Lehi City.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Utah County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-09-12T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-09-12. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-09-RM118 (2024-09-12) · Layton City (Davis County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1191571.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-09-RM118' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-09-RM118',
      'Board of Water Resources Approval: Layton City (Davis County)',
      'Layton City water funding (Board of Water Resources)',
      'Authorized and committed 65% of the project cost, up to $2,284,100, as a secondary meter grant for Layton City. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Davis County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized and committed 65% of the project cost, up to $2,284,100, as a secondary meter grant for Layton City.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Davis County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-09-12T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-09-12. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-09-RM119 (2024-09-12) · Cedar Hills (Utah County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1191571.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-09-RM119' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-09-RM119',
      'Board of Water Resources Approval: Cedar Hills (Utah County)',
      'Cedar Hills water funding (Board of Water Resources)',
      'Authorized and committed 65% of the project cost, up to $1,060,000, as a secondary meter grant for Cedar Hills. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Utah County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized and committed 65% of the project cost, up to $1,060,000, as a secondary meter grant for Cedar Hills.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Utah County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-09-12T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-09-12. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-09-RM120 (2024-09-12) · Weber Basin Water Conservancy District (Davis County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1191571.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-09-RM120' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-09-RM120',
      'Board of Water Resources Approval: Weber Basin Water Conservancy District (Davis County)',
      'Weber Basin Water Conservancy District water funding (Board of Water Resources)',
      'Authorized and committed 65% of the project cost, up to $4,886,700, as a secondary meter grant for Weber Basin Water Conservancy District. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Davis County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized and committed 65% of the project cost, up to $4,886,700, as a secondary meter grant for Weber Basin Water Conservancy District.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Davis County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-09-12T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-09-12. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-09-RM121-GRANT (2024-09-12) · Davis & Weber Counties Canal Company (Davis County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1191571.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-09-RM121-GRANT' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-09-RM121-GRANT',
      'Board of Water Resources Approval: Davis & Weber Counties Canal Company (Davis County)',
      'Davis & Weber Counties Canal Company water funding (Board of Water Resources)',
      'Authorized and committed 65% of the project cost, up to $2,600,000, as a secondary meter grant for Davis and Weber Counties Canal Company. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Davis County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized and committed 65% of the project cost, up to $2,600,000, as a secondary meter grant for Davis and Weber Counties Canal Company.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Davis County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-09-12T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-09-12. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-09-RM122 (2024-09-12) · Hooper Irrigation Company (Weber County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1191571.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-09-RM122' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-09-RM122',
      'Board of Water Resources Approval: Hooper Irrigation Company (Weber County)',
      'Hooper Irrigation Company water funding (Board of Water Resources)',
      'Authorized and committed 65% of the project cost, up to $271,000, as a secondary meter grant for Hooper Irrigation Company. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Weber County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized and committed 65% of the project cost, up to $271,000, as a secondary meter grant for Hooper Irrigation Company.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Weber County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-09-12T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-09-12. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-09-RM123-GRANT (2024-09-12) · Benchland Water District (Davis County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1191571.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-09-RM123-GRANT' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-09-RM123-GRANT',
      'Board of Water Resources Approval: Benchland Water District (Davis County)',
      'Benchland Water District water funding (Board of Water Resources)',
      'Authorized and committed 63.9% of the project cost, up to $5,000,000, as a secondary meter grant for Benchland Water District. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Davis County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized and committed 63.9% of the project cost, up to $5,000,000, as a secondary meter grant for Benchland Water District.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Davis County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-09-12T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-09-12. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-09-RM124 (2024-09-12) · Coalville City (Summit County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1191571.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-09-RM124' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-09-RM124',
      'Board of Water Resources Approval: Coalville City (Summit County)',
      'Coalville City water funding (Board of Water Resources)',
      'Authorized and committed 65% of the project cost, up to $81,250, as a secondary meter grant for Coalville City. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Summit County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized and committed 65% of the project cost, up to $81,250, as a secondary meter grant for Coalville City.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Summit County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-09-12T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-09-12. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-09-RM125 (2024-09-12) · Midway Irrigation Company (Wasatch County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1191571.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-09-RM125' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-09-RM125',
      'Board of Water Resources Approval: Midway Irrigation Company (Wasatch County)',
      'Midway Irrigation Company water funding (Board of Water Resources)',
      'Authorized and committed 34.5% of the project cost, up to $380,000, as a secondary meter grant for Midway Irrigation Company. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Wasatch County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized and committed 34.5% of the project cost, up to $380,000, as a secondary meter grant for Midway Irrigation Company.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Wasatch County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-09-12T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-09-12. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-09-RM117-LOAN (2024-09-12) · Lehi City (Utah County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1191571.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-09-RM117-LOAN' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-09-RM117-LOAN',
      'Board of Water Resources Approval: Lehi City (Utah County)',
      'Lehi City water funding (Board of Water Resources)',
      'Authorized 29.75% of the project cost, up to $1,690,000, as a secondary meter loan at 1% interest over 15 years, for Lehi City. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Utah County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized 29.75% of the project cost, up to $1,690,000, as a secondary meter loan at 1% interest over 15 years, for Lehi City.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Utah County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-09-12T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-09-12. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-09-RM121-LOAN (2024-09-12) · Davis & Weber Counties Canal Company (Davis County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1191571.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-09-RM121-LOAN' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-09-RM121-LOAN',
      'Board of Water Resources Approval: Davis & Weber Counties Canal Company (Davis County)',
      'Davis & Weber Counties Canal Company water funding (Board of Water Resources)',
      'Authorized 29.75% of the project cost, up to $1,190,000, as a secondary meter loan at 1% interest over 15 years, for Davis and Weber Counties Canal Company. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Davis County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized 29.75% of the project cost, up to $1,190,000, as a secondary meter loan at 1% interest over 15 years, for Davis and Weber Counties Canal Company.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Davis County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-09-12T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-09-12. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-09-RM123-LOAN (2024-09-12) · Benchland Water District (Davis County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1191571.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-09-RM123-LOAN' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-09-RM123-LOAN',
      'Board of Water Resources Approval: Benchland Water District (Davis County)',
      'Benchland Water District water funding (Board of Water Resources)',
      'Authorized 30.7% of the project cost, up to $2,406,000, as a secondary meter loan at 1% interest over 15 years, for Benchland Water District. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Davis County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized 30.7% of the project cost, up to $2,406,000, as a secondary meter loan at 1% interest over 15 years, for Benchland Water District.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Davis County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-09-12T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-09-12. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-09-RM126-128 (2024-09-12) · Herriman City, South Jordan City, and Washington County Water Conservancy District (Salt Lake and Washington Counties)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1191571.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-09-RM126-128' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-09-RM126-128',
      'Board of Water Resources Approval: Herriman City, South Jordan City, and Washington County Water Conservancy District (Salt Lake and Washington Counties)',
      'Herriman City, South Jordan City, and Washington County Water Conservancy District water funding (Board of Water Resources)',
      'Authorized and committed up to $1,585,000 as a water conservation grant, with up to an additional $415,000 if funds are available at reimbursement, for Herriman City, South Jordan City, and Washington County Water Conservancy District. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Salt Lake and Washington Counties',
        'greatSaltLakeBasin', false,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized and committed up to $1,585,000 as a water conservation grant, with up to an additional $415,000 if funds are available at reimbursement, for Herriman City, South Jordan City, and Washington County Water Conservancy District.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-09-12T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-09-12. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-10-RE482 (2024-10-10) · Davis & Weber Counties Canal Company (Davis County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1214911.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-10-RE482' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-10-RE482',
      'Board of Water Resources Approval: Davis & Weber Counties Canal Company (Davis County)',
      'Davis & Weber Counties Canal Company water funding (Board of Water Resources)',
      'Authorized 85% of the project cost, up to $2,825,000, at 3.17% interest over 15 years, for the Davis and Weber Counties Canal Company 1800 North Pipeline. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Davis County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized 85% of the project cost, up to $2,825,000, at 3.17% interest over 15 years, for the Davis and Weber Counties Canal Company 1800 North Pipeline.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Davis County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-10-10T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-10-10. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-10-RE478 (2024-10-10) · Wellsville-Mendon Conservancy District (Cache County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1214911.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-10-RE478' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-10-RE478',
      'Board of Water Resources Approval: Wellsville-Mendon Conservancy District (Cache County)',
      'Wellsville-Mendon Conservancy District water funding (Board of Water Resources)',
      'Committed 28.7% of the project cost, up to $1,393,000, at 1.38% interest over 27 years, to pressurize 3.3 miles of upper canal. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Cache County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 28.7% of the project cost, up to $1,393,000, at 1.38% interest over 27 years, to pressurize 3.3 miles of upper canal.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Cache County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-10-10T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-10-10. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-10-RE481 (2024-10-10) · Peterson Pipeline Association (Morgan County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1214911.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-10-RE481' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-10-RE481',
      'Board of Water Resources Approval: Peterson Pipeline Association (Morgan County)',
      'Peterson Pipeline Association water funding (Board of Water Resources)',
      'Committed 85% of the project cost, up to $882,000, at 0% interest over 25 years, for Peterson Pipeline Association. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Morgan County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 85% of the project cost, up to $882,000, at 0% interest over 25 years, for Peterson Pipeline Association.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Morgan County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-10-10T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-10-10. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-10-RC067 (2024-10-10) · Twin Creeks Special Service District (Jones Dam) (Wasatch County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1214911.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-10-RC067' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-10-RC067',
      'Board of Water Resources Approval: Twin Creeks Special Service District (Jones Dam) (Wasatch County)',
      'Twin Creeks Special Service District (Jones Dam) water funding (Board of Water Resources)',
      'Committed an additional $352,000 in dam safety grant funds, bringing the Board share to 80% of the project cost, up to $2,192,000, for Jones Dam. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Wasatch County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed an additional $352,000 in dam safety grant funds, bringing the Board share to 80% of the project cost, up to $2,192,000, for Jones Dam.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water_storage') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water_storage', false, 'yea_supports',
      'Committed an additional $352,000 in dam safety grant funds, bringing the Board share to 80% of the project cost, up to $2,192,000, for Jones Dam.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Wasatch County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-10-10T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-10-10. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-10-RE486 (2024-10-10) · Sterling Irrigation Company (Sanpete County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1214911.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-10-RE486' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-10-RE486',
      'Board of Water Resources Approval: Sterling Irrigation Company (Sanpete County)',
      'Sterling Irrigation Company water funding (Board of Water Resources)',
      'Authorized and committed 21.9% of the project cost, up to $250,000, at 0% interest over 25 years, for Sterling Irrigation Company. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Sanpete County',
        'greatSaltLakeBasin', false,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized and committed 21.9% of the project cost, up to $250,000, at 0% interest over 25 years, for Sterling Irrigation Company.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-10-10T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-10-10. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-10-RE489 (2024-10-10) · West Panguitch Irrigation & Reservoir Company (Garfield County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1214911.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-10-RE489' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-10-RE489',
      'Board of Water Resources Approval: West Panguitch Irrigation & Reservoir Company (Garfield County)',
      'West Panguitch Irrigation & Reservoir Company water funding (Board of Water Resources)',
      'Authorized and committed 85% of the project cost, up to $4,250,000, at 1% interest over 30 years, to replace Panguitch Lake Dam, with the caveat that capacity cannot increase. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Garfield County',
        'greatSaltLakeBasin', false,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized and committed 85% of the project cost, up to $4,250,000, at 1% interest over 30 years, to replace Panguitch Lake Dam, with the caveat that capacity cannot increase.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water_storage') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water_storage', false, 'yea_supports',
      'Authorized and committed 85% of the project cost, up to $4,250,000, at 1% interest over 30 years, to replace Panguitch Lake Dam, with the caveat that capacity cannot increase.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-10-10T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-10-10. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-12-RE490 (2024-12-11) · Clinton City (Davis County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1227747.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-12-RE490' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-12-RE490',
      'Board of Water Resources Approval: Clinton City (Davis County)',
      'Clinton City water funding (Board of Water Resources)',
      'Authorized 85% of the project cost, up to $3,900,000, at 3.09% interest over 15 years, for Clinton City. The earlier motion for a 20-year term did not pass; this second motion passed. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Davis County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized 85% of the project cost, up to $3,900,000, at 3.09% interest over 15 years, for Clinton City. The earlier motion for a 20-year term did not pass; this second motion passed.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Davis County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-12-11T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-12-11. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-12-RE491 (2024-12-11) · Draper Irrigation Company (Salt Lake County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1227747.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-12-RE491' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-12-RE491',
      'Board of Water Resources Approval: Draper Irrigation Company (Salt Lake County)',
      'Draper Irrigation Company water funding (Board of Water Resources)',
      'Authorized 85% of the project cost, up to $962,000, at 0% interest over 25 years, for Draper Irrigation Company. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: eight voted in favor, Brian Steed voted no.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Salt Lake County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'eight voted in favor, Brian Steed voted no',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized 85% of the project cost, up to $962,000, at 0% interest over 25 years, for Draper Irrigation Company.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Salt Lake County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-12-11T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-12-11. Vote: eight voted in favor, Brian Steed voted no.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-12-RL593 (2024-12-11) · Heber City (Wasatch County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1227747.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-12-RL593' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-12-RL593',
      'Board of Water Resources Approval: Heber City (Wasatch County)',
      'Heber City water funding (Board of Water Resources)',
      'Committed 85% of the project cost, up to $3,032,000, at 0% interest over 25 years, for Heber City drinking water. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Wasatch County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 85% of the project cost, up to $3,032,000, at 0% interest over 25 years, for Heber City drinking water.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Wasatch County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-12-11T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-12-11. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-12-RM088 (2024-12-11) · Glenwood Irrigation Company (Sevier County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1227747.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-12-RM088' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-12-RM088',
      'Board of Water Resources Approval: Glenwood Irrigation Company (Sevier County)',
      'Glenwood Irrigation Company water funding (Board of Water Resources)',
      'Committed 25.5% of the project cost, up to $280,000, at 1% interest over 15 years, for Glenwood Irrigation Company. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Sevier County',
        'greatSaltLakeBasin', false,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 25.5% of the project cost, up to $280,000, at 1% interest over 15 years, for Glenwood Irrigation Company.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-12-11T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-12-11. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-12-RM116 (2024-12-11) · Bountiful Irrigation District (Davis County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1227747.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-12-RM116' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-12-RM116',
      'Board of Water Resources Approval: Bountiful Irrigation District (Davis County)',
      'Bountiful Irrigation District water funding (Board of Water Resources)',
      'Committed 25.5% of the project cost, up to $2,692,000, as a loan at 1% interest over 15 years, for Bountiful Irrigation District secondary water meters. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Davis County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 25.5% of the project cost, up to $2,692,000, as a loan at 1% interest over 15 years, for Bountiful Irrigation District secondary water meters.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Davis County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-12-11T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-12-11. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-12-RM123 (2024-12-11) · Benchland Water District (Davis County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1227747.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-12-RM123' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-12-RM123',
      'Board of Water Resources Approval: Benchland Water District (Davis County)',
      'Benchland Water District water funding (Board of Water Resources)',
      'Committed 30.7% of the project cost, up to $2,406,000, as a loan at 1% interest over 15 years, for Benchland Water District secondary water meters. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Davis County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 30.7% of the project cost, up to $2,406,000, as a loan at 1% interest over 15 years, for Benchland Water District secondary water meters.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Davis County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-12-11T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-12-11. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-12-RL594 (2024-12-11) · Heber City (Wasatch County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1227747.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-12-RL594' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-12-RL594',
      'Board of Water Resources Approval: Heber City (Wasatch County)',
      'Heber City water funding (Board of Water Resources)',
      'Authorized and committed 85% of the project cost, up to $1,343,000, at 0% interest over 25 years, for Heber City. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: seven voted in favor, Brian Steed and Dana Van Horn voted no.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Wasatch County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'seven voted in favor, Brian Steed and Dana Van Horn voted no',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized and committed 85% of the project cost, up to $1,343,000, at 0% interest over 25 years, for Heber City.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Wasatch County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-12-11T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-12-11. Vote: seven voted in favor, Brian Steed and Dana Van Horn voted no.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2024-12-RE446 (2024-12-11) · Provo River Water Users Association (Utah County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1227747.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2024-12-RE446' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2024-12-RE446',
      'Board of Water Resources Approval: Provo River Water Users Association (Utah County)',
      'Provo River Water Users Association water funding (Board of Water Resources)',
      'Authorized an additional 4% of the project cost, up to $4,000,000, at 1% interest over 35 years, for Provo River Water Users Association. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: eight voted in favor, Brian Steed voted no.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Utah County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'eight voted in favor, Brian Steed voted no',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized an additional 4% of the project cost, up to $4,000,000, at 1% interest over 35 years, for Provo River Water Users Association.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Utah County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-12-11T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2024-12-11. Vote: eight voted in favor, Brian Steed voted no.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2025-01-RE482 (2025-01-30) · Davis & Weber Counties Canal Company (Davis County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1250349.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-01-RE482' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-01-RE482',
      'Board of Water Resources Approval: Davis & Weber Counties Canal Company (Davis County)',
      'Davis & Weber Counties Canal Company water funding (Board of Water Resources)',
      'Committed 85% of the project cost, up to $2,825,000, at 3.17% interest over 15 years, for the Davis and Weber Counties Canal Company 1800 North Pipeline. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Davis County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 85% of the project cost, up to $2,825,000, at 3.17% interest over 15 years, for the Davis and Weber Counties Canal Company 1800 North Pipeline.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Davis County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-01-30T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2025-01-30. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2025-01-RE483 (2025-01-30) · Davis & Weber Counties Canal Company (Davis County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1250349.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-01-RE483' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-01-RE483',
      'Board of Water Resources Approval: Davis & Weber Counties Canal Company (Davis County)',
      'Davis & Weber Counties Canal Company water funding (Board of Water Resources)',
      'Committed 42.5% of the project cost, up to $3,200,000, at 1.95% interest over 30 years, for the Davis and Weber Counties Canal Company MIDA Canal project. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Davis County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 42.5% of the project cost, up to $3,200,000, at 1.95% interest over 30 years, for the Davis and Weber Counties Canal Company MIDA Canal project.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Davis County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-01-30T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2025-01-30. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2025-01-RM121 (2025-01-30) · Davis & Weber Counties Canal Company (Davis County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1250349.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-01-RM121' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-01-RM121',
      'Board of Water Resources Approval: Davis & Weber Counties Canal Company (Davis County)',
      'Davis & Weber Counties Canal Company water funding (Board of Water Resources)',
      'Committed 29.75% of the project cost, up to $1,190,000, at 1% interest over 15 years, as a secondary meter loan for Davis and Weber Counties Canal Company. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Davis County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 29.75% of the project cost, up to $1,190,000, at 1% interest over 15 years, as a secondary meter loan for Davis and Weber Counties Canal Company.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Davis County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-01-30T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2025-01-30. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2025-01-RE491 (2025-01-30) · Draper Irrigation Company (Salt Lake County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1250349.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-01-RE491' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-01-RE491',
      'Board of Water Resources Approval: Draper Irrigation Company (Salt Lake County)',
      'Draper Irrigation Company water funding (Board of Water Resources)',
      'Committed 85% of the project cost, up to $962,000, at 0% interest over 25 years, for Draper Irrigation Company. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Salt Lake County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 85% of the project cost, up to $962,000, at 0% interest over 25 years, for Draper Irrigation Company.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Salt Lake County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-01-30T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2025-01-30. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2025-01-WATER-BILLING-PILOTS (2025-01-30) · Transparent water billing pilot projects (Utah (statewide))
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1250349.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-01-WATER-BILLING-PILOTS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-01-WATER-BILLING-PILOTS',
      'Board of Water Resources Approval: Transparent water billing pilot projects (Utah (statewide))',
      'Transparent water billing pilot projects water funding (Board of Water Resources)',
      'Pre-approved grants for additional transparent water billing pilot projects, each paying up to 50% of project costs and not exceeding available funding. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: Dana Van Horn voted no; Juliette Tennert, William Merkley, Brian Steed and Spencer Jones voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Utah (statewide)',
        'greatSaltLakeBasin', false,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'Dana Van Horn voted no; Juliette Tennert, William Merkley, Brian Steed and Spencer Jones voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Pre-approved grants for additional transparent water billing pilot projects, each paying up to 50% of project costs and not exceeding available funding.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-01-30T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2025-01-30. Vote: Dana Van Horn voted no; Juliette Tennert, William Merkley, Brian Steed and Spencer Jones voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2025-03-RE488 (2025-03-19) · North Creek Irrigation Company of Mt. Pleasant (Sanpete County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1273599.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-03-RE488' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-03-RE488',
      'Board of Water Resources Approval: North Creek Irrigation Company of Mt. Pleasant (Sanpete County)',
      'North Creek Irrigation Company of Mt. Pleasant water funding (Board of Water Resources)',
      'Authorized 30.7% of the project cost, up to $1,732,000, at 1% interest over about 27 years, for North Creek Irrigation Company of Mt. Pleasant. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Sanpete County',
        'greatSaltLakeBasin', false,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized 30.7% of the project cost, up to $1,732,000, at 1% interest over about 27 years, for North Creek Irrigation Company of Mt. Pleasant.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-03-19T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2025-03-19. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2025-03-RL591 (2025-03-19) · Hurricane City (Washington County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1273599.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-03-RL591' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-03-RL591',
      'Board of Water Resources Approval: Hurricane City (Washington County)',
      'Hurricane City water funding (Board of Water Resources)',
      'Committed 33.5% of the project cost, up to $12,665,000, at 0% interest over 25 years, for Hurricane City culinary and secondary water improvements. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Washington County',
        'greatSaltLakeBasin', false,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 33.5% of the project cost, up to $12,665,000, at 0% interest over 25 years, for Hurricane City culinary and secondary water improvements.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-03-19T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2025-03-19. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2025-03-RE446 (2025-03-19) · Provo River Water Users Association (Utah County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1273599.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-03-RE446' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-03-RE446',
      'Board of Water Resources Approval: Provo River Water Users Association (Utah County)',
      'Provo River Water Users Association water funding (Board of Water Resources)',
      'Committed an additional 4% of the project cost, up to $4,000,000, at 1% interest over 35 years, for Provo River Water Users Association. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: Brian Steed voted no, Tim Hawkes abstained, four voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Utah County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'Brian Steed voted no, Tim Hawkes abstained, four voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed an additional 4% of the project cost, up to $4,000,000, at 1% interest over 35 years, for Provo River Water Users Association.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Utah County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-03-19T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2025-03-19. Vote: Brian Steed voted no, Tim Hawkes abstained, four voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2025-03-RC068 (2025-03-19) · Twin Creeks Special Service District (Lindsay-Bennett Dam) (Wasatch County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1273599.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-03-RC068' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-03-RC068',
      'Board of Water Resources Approval: Twin Creeks Special Service District (Lindsay-Bennett Dam) (Wasatch County)',
      'Twin Creeks Special Service District (Lindsay-Bennett Dam) water funding (Board of Water Resources)',
      'Committed an additional $256,000, bringing the Board share to 80% of the project cost, up to $744,000, as a dam safety grant for Lindsay-Bennett Dam. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Wasatch County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed an additional $256,000, bringing the Board share to 80% of the project cost, up to $744,000, as a dam safety grant for Lindsay-Bennett Dam.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water_storage') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water_storage', false, 'yea_supports',
      'Committed an additional $256,000, bringing the Board share to 80% of the project cost, up to $744,000, as a dam safety grant for Lindsay-Bennett Dam.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Wasatch County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-03-19T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2025-03-19. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2025-03-RE493 (2025-03-19) · Dry Gulch Irrigation Company (Duchesne County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1273599.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-03-RE493' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-03-RE493',
      'Board of Water Resources Approval: Dry Gulch Irrigation Company (Duchesne County)',
      'Dry Gulch Irrigation Company water funding (Board of Water Resources)',
      'Authorized 77% of the project cost, up to $492,000, at 0% interest over 15 years, for Dry Gulch Irrigation Company. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Duchesne County',
        'greatSaltLakeBasin', false,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized 77% of the project cost, up to $492,000, at 0% interest over 15 years, for Dry Gulch Irrigation Company.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-03-19T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2025-03-19. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2025-05-RE495 (2025-05-15) · Co-op Farm Irrigation Company (Weber County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1295745.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-05-RE495' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-05-RE495',
      'Board of Water Resources Approval: Co-op Farm Irrigation Company (Weber County)',
      'Co-op Farm Irrigation Company water funding (Board of Water Resources)',
      'Authorized 17.5% of the project cost, up to $348,000, at 0% interest over 15 years, for Co-op Farm Irrigation Company. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Weber County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized 17.5% of the project cost, up to $348,000, at 0% interest over 15 years, for Co-op Farm Irrigation Company.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Weber County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-05-15T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2025-05-15. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2025-05-RE496 (2025-05-15) · Huntsville South Bench Canal Company (Weber County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1295745.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-05-RE496' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-05-RE496',
      'Board of Water Resources Approval: Huntsville South Bench Canal Company (Weber County)',
      'Huntsville South Bench Canal Company water funding (Board of Water Resources)',
      'Authorized 16.1% of the project cost, up to $320,000, at 0% interest over 15 years, for Huntsville South Bench Canal Company. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Weber County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized 16.1% of the project cost, up to $320,000, at 0% interest over 15 years, for Huntsville South Bench Canal Company.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Weber County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-05-15T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2025-05-15. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2025-05-RE497 (2025-05-15) · Powder Mountain Water and Sewer Improvement District (Weber County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1295745.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-05-RE497' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-05-RE497',
      'Board of Water Resources Approval: Powder Mountain Water and Sewer Improvement District (Weber County)',
      'Powder Mountain Water and Sewer Improvement District water funding (Board of Water Resources)',
      'Authorized 77% of the project cost, up to $1,395,000, at 3.33% interest over 30 years, for Powder Mountain Water and Sewer Improvement District. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Weber County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized 77% of the project cost, up to $1,395,000, at 3.33% interest over 30 years, for Powder Mountain Water and Sewer Improvement District.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Weber County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-05-15T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2025-05-15. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2025-05-RL591 (2025-05-15) · Hurricane City (Washington County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1295745.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-05-RL591' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-05-RL591',
      'Board of Water Resources Approval: Hurricane City (Washington County)',
      'Hurricane City water funding (Board of Water Resources)',
      'Authorized and committed an additional $1,282,000 from the C&D Fund, at 3.33% interest over 25 years, for Hurricane City. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Washington County',
        'greatSaltLakeBasin', false,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized and committed an additional $1,282,000 from the C&D Fund, at 3.33% interest over 25 years, for Hurricane City.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-05-15T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2025-05-15. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2025-06-RE494 (2025-06-26) · Washington County Water Conservancy District (Washington County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1315343.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-06-RE494' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-06-RE494',
      'Board of Water Resources Approval: Washington County Water Conservancy District (Washington County)',
      'Washington County Water Conservancy District water funding (Board of Water Resources)',
      'Authorized 47.2% of Phase I project costs, up to $195,000,000, at 0.5% interest over 40 years, for Washington County Water Conservancy District. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Washington County',
        'greatSaltLakeBasin', false,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized 47.2% of Phase I project costs, up to $195,000,000, at 0.5% interest over 40 years, for Washington County Water Conservancy District.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-06-26T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2025-06-26. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2025-06-RC070 (2025-06-26) · Washington County Water Conservancy District (Kolob Dam) (Washington County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1315343.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-06-RC070' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-06-RC070',
      'Board of Water Resources Approval: Washington County Water Conservancy District (Kolob Dam) (Washington County)',
      'Washington County Water Conservancy District (Kolob Dam) water funding (Board of Water Resources)',
      'Committed 80% of the project cost, up to $1,200,000, as a dam safety grant for Kolob Dam. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Washington County',
        'greatSaltLakeBasin', false,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 80% of the project cost, up to $1,200,000, as a dam safety grant for Kolob Dam.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water_storage') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water_storage', false, 'yea_supports',
      'Committed 80% of the project cost, up to $1,200,000, as a dam safety grant for Kolob Dam.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-06-26T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2025-06-26. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2025-08-RE499 (2025-08-21) · Lake Creek Irrigation Company (Wasatch County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1338203.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-08-RE499' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-08-RE499',
      'Board of Water Resources Approval: Lake Creek Irrigation Company (Wasatch County)',
      'Lake Creek Irrigation Company water funding (Board of Water Resources)',
      'Authorized 85% of the project cost, up to $8,645,000, at 1.26% interest over 30 years, for Lake Creek Irrigation Company. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Wasatch County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Authorized 85% of the project cost, up to $8,645,000, at 1.26% interest over 30 years, for Lake Creek Irrigation Company.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Wasatch County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-08-21T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2025-08-21. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2025-08-RE472 (2025-08-21) · Davis & Weber Counties Canal Company (Davis County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1338203.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-08-RE472' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-08-RE472',
      'Board of Water Resources Approval: Davis & Weber Counties Canal Company (Davis County)',
      'Davis & Weber Counties Canal Company water funding (Board of Water Resources)',
      'Committed 85% of the project cost, up to $999,000, at 0% interest over 20 years, for the Davis and Weber Counties Canal Company penstock replacement. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: all voted in favor.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Davis County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 85% of the project cost, up to $999,000, at 0% interest over 20 years, for the Davis and Weber Counties Canal Company penstock replacement.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Davis County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-08-21T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2025-08-21. Vote: all voted in favor.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2025-08-RE495 (2025-08-21) · Co-op Farm Irrigation Company (Weber County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1338203.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-08-RE495' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-08-RE495',
      'Board of Water Resources Approval: Co-op Farm Irrigation Company (Weber County)',
      'Co-op Farm Irrigation Company water funding (Board of Water Resources)',
      'Committed 17.5% of the project cost, up to $348,000, at 0% interest over 15 years, for Co-op Farm Irrigation Company. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: Dana Van Horn, William Merkley and Blaine Ipson voted in favor; Juliette Tennert and Brian Steed opposed.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Weber County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'Dana Van Horn, William Merkley and Blaine Ipson voted in favor; Juliette Tennert and Brian Steed opposed',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 17.5% of the project cost, up to $348,000, at 0% interest over 15 years, for Co-op Farm Irrigation Company.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Weber County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-08-21T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2025-08-21. Vote: Dana Van Horn, William Merkley and Blaine Ipson voted in favor; Juliette Tennert and Brian Steed opposed.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2025-08-RE496 (2025-08-21) · Huntsville South Bench Canal Company (Weber County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1338203.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-08-RE496' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-08-RE496',
      'Board of Water Resources Approval: Huntsville South Bench Canal Company (Weber County)',
      'Huntsville South Bench Canal Company water funding (Board of Water Resources)',
      'Committed 16.1% of the project cost, up to $320,000, at 0% interest over 15 years, for Huntsville South Bench Canal Company. Approved by Utah''s Board of Water Resources (9 of 9 voting members appointed by Gov. Cox). Vote: Dana Van Horn, William Merkley and Blaine Ipson voted in favor; Brian Steed and Juliette Tennert opposed.',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Weber County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'Dana Van Horn, William Merkley and Blaine Ipson voted in favor; Brian Steed and Juliette Tennert opposed',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Committed 16.1% of the project cost, up to $320,000, at 0% interest over 15 years, for Huntsville South Bench Canal Company.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, delivery efficiency, or dam safety in Weber County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-08-21T00:00:00Z', u,
    'Approved by the Board of Water Resources (9 of 9 voting members Cox appointees) on 2025-08-21. Vote: Dana Van Horn, William Merkley and Blaine Ipson voted in favor; Brian Steed and Juliette Tennert opposed.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;
