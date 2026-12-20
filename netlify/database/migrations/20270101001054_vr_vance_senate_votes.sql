-- ---------------------------------------------------------------------------
-- J.D. Vance — U.S. Senate voting record (118th Congress + 119th roll 1), attributed
-- on Senate rolls already in the record
-- ---------------------------------------------------------------------------
-- 48 member votes filled across 48 Senate roll calls already in the record
-- 1 newly admitted member gains his Senate record: vance
-- 0 measures created · 0 roll calls created · 0 issue mappings created · 0 new issue keys
-- 0 stated positions written · 0 issue rows changed · 0 existing cells rewritten
-- Windows: 118/1 (14), 118/2 (33), 119/1 (1)
-- Positions: 22 nay · 14 yea · 12 not voting
--
-- WHY VANCE COULD NOT BE ATTRIBUTED BEFORE
-- Every one of the 48 rolls below was already here and already carries curated issue
-- mappings. The ingest attributes a vote only to a member in db/vr-member-map.json, and
-- vance was not admitted to the roster ceiling (db/vr-roster-admitted.json), so every
-- Senate roll he voted on lost his row. Wave vance_senate_record_dec2026 admits him and
-- scripts/vr-gen-member-map.mjs now names him in SEED_SLUGS.
--
-- IDENTITY
--   J.D. Vance → vance · Bioguide V000137 · LIS S421 · R-OH · Senate 2023-01-03 to
--   2025-01-10 (resigned to become Vice President). The Senate identifies a voter by
--   LIS id, so S421 is what connects the slug to each vote below.
--
-- SOURCE
-- Each cell is read from the Senate's own roll-call XML:
--   https://www.senate.gov/legislative/LIS/roll_call_votes/vote<congress><session>/vote_<congress>_<session>_<roll>.xml
-- is_party is recomputed from the Republican yea/nay split on that same document; a
-- not-voting cell stores is_party NULL (no recorded vote, no side).
--
-- 119/1 roll 2 (S. 5, motion to proceed, Jan 13, 2025) is NOT written: Vance had already
-- resigned his Senate seat, and the Senate's document does not list him on that roll.
--
-- ON CONFLICT (rollcall_id, politician_id) DO NOTHING throughout, so re-applying this
-- migration is a no-op and it can never overwrite a stored vote.

DO $$
DECLARE
  rc BIGINT;
  n_cells INT;
BEGIN

  -- senate 118/1 roll 146 · H.R. 3746 · On Passage of the Bill H.R. 3746 · 2023-06-01
  --   all keys: cut_spending, debt_ceiling, edu_college_cost, energy_production, gov_services, homeless, irs_funding, national_debt, permitting_reform, safety_net_work_requirements, student_debt_college_access, veterans
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1181/vote_118_1_00146.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 1
     AND roll_number = 146 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/1 roll 146 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'nay', 'with_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/1 roll 171 · H.J.Res. 44 · On the Joint Resolution H.J.Res. 44 · 2023-06-22
  --   all keys: gov_regulation, gun_rights, gun_safety
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1181/vote_118_1_00171.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 1
     AND roll_number = 171 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/1 roll 171 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'yea', 'with_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/1 roll 227 · H.R. 4366 · On the Cloture Motion H.R. 4366 · 2023-09-12
  --   all keys: gmo_rules
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1181/vote_118_1_00227.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 1
     AND roll_number = 227 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/1 roll 227 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'yea', 'with_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/1 roll 228 · H.R. 4366 · On the Motion to Proceed H.R. 4366 · 2023-09-14
  --   all keys: gmo_rules
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1181/vote_118_1_00228.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 1
     AND roll_number = 228 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/1 roll 228 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'yea', 'with_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/1 roll 268 · S.Amdt. 1354 · On the Amendment S.Amdt. 1354 to S.Amdt. 1092 to H.R. 4366 (No short title on file) · 2023-10-25
  --   all keys: gun_rights, gun_safety, veterans
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1181/vote_118_1_00268.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 1
     AND roll_number = 268 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/1 roll 268 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'yea', 'with_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/1 roll 284 · H.R. 4366 · On Passage of the Bill H.R. 4366 · 2023-11-01
  --   all keys: gmo_rules
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1181/vote_118_1_00284.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 1
     AND roll_number = 284 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/1 roll 284 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'yea', 'with_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/1 roll 309 · H.R. 6126 · On the Motion to Table H.R. 6126 · 2023-11-14
  --   all keys: cut_spending, israel_support, strong_defense
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1181/vote_118_1_00309.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 1
     AND roll_number = 309 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/1 roll 309 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'nay', 'with_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/1 roll 313 · H.R. 2670 · On the Motion (Motion to Insist on the Senate Amendment to H.R. 2670, Agree to the Request for Conference, and Authorize the Chair to Appoint Conferees) · 2023-11-15
  --   all keys: child_care, end_dei, fisa_surveillance, immig_fentanyl, israel_support, military_pay_families, nuclear_weapons, privacy_rights, strong_defense, taiwan_support, ukraine_aid
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1181/vote_118_1_00313.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 1
     AND roll_number = 313 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/1 roll 313 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'yea', 'with_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/1 roll 332 · H.R. 815 · On Cloture on the Motion to Proceed H.R. 815 · 2023-12-06
  --   all keys: america_first_fp, china_policy, foreign_balance, immig_fentanyl, iran_policy, israel_military_aid, israel_support, privacy_rights, restraint, russia_sanctions, taiwan_support, tech_balance, tiktok_ban, ukraine_aid, ukraine_policy
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1181/vote_118_1_00332.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 1
     AND roll_number = 332 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/1 roll 332 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'nay', 'with_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/1 roll 334 · H.R. 2670 · On the Motion to Proceed H.R. 2670 · 2023-12-07
  --   all keys: child_care, end_dei, fisa_surveillance, immig_fentanyl, israel_support, military_pay_families, nuclear_weapons, privacy_rights, strong_defense, taiwan_support, ukraine_aid
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1181/vote_118_1_00334.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 1
     AND roll_number = 334 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/1 roll 334 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'nay', 'against_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/1 roll 340 · H.R. 2670 · On the Motion to Table H.R. 2670 · 2023-12-12
  --   all keys: child_care, end_dei, fisa_surveillance, immig_fentanyl, israel_support, military_pay_families, nuclear_weapons, privacy_rights, strong_defense, taiwan_support, ukraine_aid
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1181/vote_118_1_00340.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 1
     AND roll_number = 340 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/1 roll 340 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'yea', 'against_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/1 roll 341 · H.R. 2670 · On the Cloture Motion H.R. 2670 · 2023-12-12
  --   all keys: child_care, end_dei, fisa_surveillance, immig_fentanyl, israel_support, military_pay_families, nuclear_weapons, privacy_rights, strong_defense, taiwan_support, ukraine_aid
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1181/vote_118_1_00341.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 1
     AND roll_number = 341 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/1 roll 341 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'nay', 'against_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/1 roll 342 · H.R. 2670 · On the Motion (Motion to Waive the Rule 28 Point of Order Re: Section 7902 of the Conference Report to Accompany H.R. 2670) · 2023-12-13
  --   all keys: child_care, end_dei, fisa_surveillance, immig_fentanyl, israel_support, military_pay_families, nuclear_weapons, privacy_rights, strong_defense, taiwan_support, ukraine_aid
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1181/vote_118_1_00342.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 1
     AND roll_number = 342 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/1 roll 342 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'nay', 'against_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/1 roll 343 · H.R. 2670 · On the Conference Report H.R. 2670 · 2023-12-13
  --   all keys: child_care, end_dei, fisa_surveillance, immig_fentanyl, israel_support, military_pay_families, nuclear_weapons, privacy_rights, strong_defense, taiwan_support, ukraine_aid
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1181/vote_118_1_00343.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 1
     AND roll_number = 343 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/1 roll 343 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'nay', 'against_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 39 · H.R. 815 · On Cloture on the Motion to Proceed H.R. 815 · 2024-02-07
  --   all keys: america_first_fp, china_policy, foreign_balance, immig_fentanyl, iran_policy, israel_military_aid, israel_support, privacy_rights, restraint, russia_sanctions, taiwan_support, tech_balance, tiktok_ban, ukraine_aid, ukraine_policy
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00039.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 39 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 39 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'nay', 'with_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 40 · H.R. 815 · On the Motion to Reconsider H.R. 815 · 2024-02-07
  --   all keys: america_first_fp, china_policy, foreign_balance, immig_fentanyl, iran_policy, israel_military_aid, israel_support, privacy_rights, restraint, russia_sanctions, taiwan_support, tech_balance, tiktok_ban, ukraine_aid, ukraine_policy
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00040.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 40 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 40 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'nay', 'with_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 41 · H.R. 815 · On Cloture on the Motion to Proceed H.R. 815 · 2024-02-08
  --   all keys: america_first_fp, china_policy, foreign_balance, immig_fentanyl, iran_policy, israel_military_aid, israel_support, privacy_rights, restraint, russia_sanctions, taiwan_support, tech_balance, tiktok_ban, ukraine_aid, ukraine_policy
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00041.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 41 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 41 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'nay', 'with_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 42 · H.R. 815 · On the Motion to Proceed H.R. 815 · 2024-02-09
  --   all keys: america_first_fp, china_policy, foreign_balance, immig_fentanyl, iran_policy, israel_military_aid, israel_support, privacy_rights, restraint, russia_sanctions, taiwan_support, tech_balance, tiktok_ban, ukraine_aid, ukraine_policy
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00042.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 42 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 42 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'nay', 'with_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 43 · H.R. 815 · On the Motion to Table H.R. 815 · 2024-02-11
  --   all keys: america_first_fp, china_policy, foreign_balance, immig_fentanyl, iran_policy, israel_military_aid, israel_support, privacy_rights, restraint, russia_sanctions, taiwan_support, tech_balance, tiktok_ban, ukraine_aid, ukraine_policy
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00043.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 43 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 43 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'not_voting', NULL)
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 44 · H.R. 815 · On the Cloture Motion H.R. 815 · 2024-02-11
  --   all keys: america_first_fp, china_policy, foreign_balance, immig_fentanyl, iran_policy, israel_military_aid, israel_support, privacy_rights, restraint, russia_sanctions, taiwan_support, tech_balance, tiktok_ban, ukraine_aid, ukraine_policy
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00044.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 44 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 44 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'nay', 'with_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 45 · H.R. 815 · On the Motion (Motion to Waive All Applicable Budgetary Discipline During the Consideration of H.R. 815) · 2024-02-12
  --   all keys: america_first_fp, china_policy, foreign_balance, immig_fentanyl, iran_policy, israel_military_aid, israel_support, privacy_rights, restraint, russia_sanctions, taiwan_support, tech_balance, tiktok_ban, ukraine_aid, ukraine_policy
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00045.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 45 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 45 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'nay', 'with_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 47 · H.R. 815 · On the Cloture Motion H.R. 815 · 2024-02-12
  --   all keys: america_first_fp, china_policy, foreign_balance, immig_fentanyl, iran_policy, israel_military_aid, israel_support, privacy_rights, restraint, russia_sanctions, taiwan_support, tech_balance, tiktok_ban, ukraine_aid, ukraine_policy
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00047.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 47 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 47 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'nay', 'with_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 48 · H.R. 815 · On Passage of the Bill H.R. 815 · 2024-02-13
  --   all keys: america_first_fp, china_policy, foreign_balance, immig_fentanyl, iran_policy, israel_military_aid, israel_support, privacy_rights, restraint, russia_sanctions, taiwan_support, tech_balance, tiktok_ban, ukraine_aid, ukraine_policy
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00048.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 48 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 48 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'nay', 'with_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 77 · H.R. 4366 · On the Motion for Attendance H.R. 4366 · 2024-03-08
  --   all keys: gmo_rules
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00077.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 77 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 77 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'nay', 'against_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 78 · H.R. 4366 · On the Motion to Table H.R. 4366 · 2024-03-08
  --   all keys: gmo_rules
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00078.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 78 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 78 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'yea', 'with_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 79 · H.R. 4366 · On the Cloture Motion H.R. 4366 · 2024-03-08
  --   all keys: gmo_rules
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00079.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 79 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 79 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'nay', 'with_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 80 · H.R. 4366 · On the Motion (Lee Motion to Concur in the House Amendment to the Senate Amendment to H.R. 4366 with an Amendment No. 1623) · 2024-03-08
  --   all keys: gmo_rules
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00080.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 80 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 80 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'not_voting', NULL)
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 81 · H.R. 4366 · On the Motion (Schmitt Motion to Concur in the House Amendment to the Senate Amendment to H.R. 4366 with an Amendment No. 1626) · 2024-03-08
  --   all keys: gmo_rules
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00081.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 81 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 81 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'yea', 'with_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 82 · H.R. 4366 · On the Motion to Refer H.R. 4366 · 2024-03-08
  --   all keys: gmo_rules
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00082.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 82 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 82 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'yea', 'with_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 83 · H.R. 4366 · On the Motion (Hagerty Motion to Concur in the House Amendment to the Senate Amendment to H.R. 4366 with an Amendment No. 1634) · 2024-03-08
  --   all keys: gmo_rules
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00083.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 83 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 83 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'yea', 'with_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 84 · H.R. 4366 · On the Motion (Schumer Motion to Concur in the House Amendment to the Senate Amendment to H.R. 4366) · 2024-03-08
  --   all keys: gmo_rules
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00084.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 84 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 84 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'nay', 'against_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 141 · H.R. 7888 · On the Cloture Motion H.R. 7888 · 2024-04-18
  --   all keys: border_security, congress_oversight, fisa_surveillance, immig_fentanyl, privacy_rights, strong_defense
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00141.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 141 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 141 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'nay', 'against_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 143 · H.R. 7888 · On the Motion to Proceed H.R. 7888 · 2024-04-19
  --   all keys: border_security, congress_oversight, fisa_surveillance, immig_fentanyl, privacy_rights, strong_defense
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00143.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 143 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 143 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'not_voting', NULL)
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 150 · H.R. 7888 · On Passage of the Bill H.R. 7888 · 2024-04-19
  --   all keys: border_security, congress_oversight, fisa_surveillance, immig_fentanyl, privacy_rights, strong_defense
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00150.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 150 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 150 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'not_voting', NULL)
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 151 · H.R. 815 · On the Motion to Table H.R. 815 · 2024-04-23
  --   all keys: america_first_fp, china_policy, foreign_balance, immig_fentanyl, iran_policy, israel_military_aid, israel_support, privacy_rights, restraint, russia_sanctions, taiwan_support, tech_balance, tiktok_ban, ukraine_aid, ukraine_policy
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00151.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 151 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 151 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'yea', 'with_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 152 · H.R. 815 · On the Cloture Motion H.R. 815 · 2024-04-23
  --   all keys: america_first_fp, china_policy, foreign_balance, immig_fentanyl, iran_policy, israel_military_aid, israel_support, privacy_rights, restraint, russia_sanctions, taiwan_support, tech_balance, tiktok_ban, ukraine_aid, ukraine_policy
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00152.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 152 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 152 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'nay', 'against_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 153 · H.R. 815 · On the Motion (Motion to Waive: Section 314(e) of the C.B.A. re: the House Amdt to the Senate Amdt to H.R. 815) · 2024-04-23
  --   all keys: america_first_fp, china_policy, foreign_balance, immig_fentanyl, iran_policy, israel_military_aid, israel_support, privacy_rights, restraint, russia_sanctions, taiwan_support, tech_balance, tiktok_ban, ukraine_aid, ukraine_policy
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00153.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 153 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 153 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'nay', 'against_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 154 · H.R. 815 · On the Motion (Motion to Concur in the House Amendment to the Senate Amendment to H.R. 815) · 2024-04-23
  --   all keys: america_first_fp, china_policy, foreign_balance, immig_fentanyl, iran_policy, israel_military_aid, israel_support, privacy_rights, restraint, russia_sanctions, taiwan_support, tech_balance, tiktok_ban, ukraine_aid, ukraine_policy
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00154.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 154 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 154 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'nay', 'against_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 292 · S.J.Res. 111 · On the Motion to Discharge S.J.Res. 111 · 2024-11-20
  --   all keys: israel_support
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00292.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 292 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 292 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'not_voting', NULL)
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 293 · S.J.Res. 113 · On the Motion to Discharge S.J.Res. 113 · 2024-11-20
  --   all keys: israel_support
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00293.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 293 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 293 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'not_voting', NULL)
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 294 · S.J.Res. 115 · On the Motion to Discharge S.J.Res. 115 · 2024-11-20
  --   all keys: israel_support
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00294.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 294 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 294 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'not_voting', NULL)
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 324 · H.R. 5009 · On the Cloture Motion H.R. 5009 · 2024-12-16
  --   all keys: child_care, china_policy, edu_parental, end_dei, lgbtq_rights, military_cyber_ai, military_pay_families, nuclear_weapons, strong_defense, taiwan_support
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00324.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 324 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 324 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'not_voting', NULL)
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 325 · H.R. 5009 · On the Motion (Motion to Concur in the House Amendment to the Senate Amendment to H.R. 5009) · 2024-12-18
  --   all keys: child_care, china_policy, edu_parental, end_dei, lgbtq_rights, military_cyber_ai, military_pay_families, nuclear_weapons, strong_defense, taiwan_support
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00325.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 325 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 325 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'not_voting', NULL)
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 326 · H.R. 82 · On Cloture on the Motion to Proceed H.R. 82 · 2024-12-18
  --   all keys: cost_living, national_debt, social_security
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00326.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 326 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 326 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'yea', 'against_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 328 · H.R. 82 · On the Motion to Proceed H.R. 82 · 2024-12-19
  --   all keys: cost_living, national_debt, social_security
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00328.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 328 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 328 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'not_voting', NULL)
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 337 · H.R. 82 · On the Motion (Motion to Waive All Applicable Budgetary Discipline Re: H.R. 82) · 2024-12-20
  --   all keys: cost_living, national_debt, social_security
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00337.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 337 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 337 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'not_voting', NULL)
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 118/2 roll 338 · H.R. 82 · On Passage of the Bill H.R. 82 · 2024-12-21
  --   all keys: cost_living, national_debt, social_security
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1182/vote_118_2_00338.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 118 AND session = 2
     AND roll_number = 338 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 118/2 roll 338 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'not_voting', NULL)
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  -- senate 119/1 roll 1 · S. 5 · On Cloture on the Motion to Proceed S. 5 · 2025-01-09
  --   all keys: border_security, deportations, state_standing, tough_on_crime
  --   https://www.senate.gov/legislative/LIS/roll_call_votes/vote1191/vote_119_1_00001.xml
  SELECT id INTO rc FROM vr_rollcalls
   WHERE chamber = 'senate' AND congress = 119 AND session = 1
     AND roll_number = 1 LIMIT 1;
  IF rc IS NULL THEN
    RAISE EXCEPTION 'Vance Senate record: senate 119/1 roll 1 is not in vr_rollcalls. This pass fills cells on rolls that already exist and creates none.';
  END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    -- LIS S421 → V000137 → vance (R-OH)
    (rc, 'vance', 'yea', 'with_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;

  SELECT count(*) INTO n_cells FROM vr_member_votes WHERE politician_id = 'vance';
  IF n_cells < 48 THEN
    RAISE EXCEPTION 'Vance Senate record: expected at least 48 stored cells for vance, found %', n_cells;
  END IF;
  RAISE NOTICE 'Vance Senate record verified: % cells stored for vance.', n_cells;
END $$;
