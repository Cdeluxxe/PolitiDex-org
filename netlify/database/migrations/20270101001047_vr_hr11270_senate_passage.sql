-- ────────────────────────────────────────────────────────────────────────────
-- H.R. 11270 (119th Congress), Farm, Food, and National Security Act of 2026: Senate passage, December 18, 2026
--
-- The Senate passed H.R. 11270 without amendment on December 18, 2026, 88-9 (Senate roll call vote 317), sending it to
-- the President. The House passed it December 11, 2026, 376-43 (Roll no. 355). H.R. 11270 and its six topic mappings
-- (farm_programs, rural_ag, snap_benefits, pesticide_rules, foreign_farmland_ownership, cannabis_reform) are already on
-- file from migration 20270101001027 and are not touched here. This migration only moves the measure status from
-- passed_house to passed_both and stores Senate roll 317 with every senator's vote.
--
-- Sources:
--   · Senate roll 317: https://www.senate.gov/legislative/LIS/roll_call_votes/vote1192/vote_119_2_00317.xml
--   · Bill: https://www.congress.gov/bill/119th-congress/house-bill/11270
--   · Senate Agriculture Committee, Dec 18, 2026: passage by 88-9, advancing the bill to the President's desk.
-- Senators are linked to the roster by LIS id (lisMap in scripts/gen-bill-standard.mjs). Sherrod Brown (S307, Ohio,
-- seated Dec 15, 2026) and Kevin Hern (S442, Oklahoma, moved to the Senate Dec 2026) are linked by hand to
-- sherrod_brown and kevin_hern, the roster ids the Senate roll itself names. 100 voters, 100 linked.
-- Every insert is guarded (idempotent); a roll the nightly ingest already stored is not duplicated.
-- No weights. No mapping rows are written.
-- ────────────────────────────────────────────────────────────────────────────
-- MERGE ORDER. Migration 20270101001047. Main's highest is 001046.

-- H.R. 11270 · 119th · Farm, Food, and National Security Act of 2026
DO $$
DECLARE m_id integer; rc integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE congress = 119 AND chamber = 'house' AND number = 'H.R. 11270' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN RAISE EXCEPTION 'H.R. 11270 is not on file; this migration only updates its status and adds Senate roll 317.'; END IF;
  UPDATE vr_measures SET status = 'passed_both', updated_at = now() WHERE id = m_id AND status = 'passed_house';
  -- senate 119/2 roll 317 · 2026-12-18 · On Passage of the Bill H.R. 11270 · Bill Passed (88-9) · 100 voters, 100 linked to the roster
  INSERT INTO vr_rollcalls (measure_id, chamber, congress, session, roll_number, vote_date, question, action_type, result, required_majority, totals, source_url, source_label)
  VALUES (m_id, 'senate', 119, 2, 317, TIMESTAMPTZ '2026-12-18T12:00:00-05:00', 'On Passage of the Bill H.R. 11270', 'passage', 'Bill Passed (88-9)', '1/2', '{"yea":88,"nay":9,"present":0,"notVoting":3,"byParty":{"D":{"yea":44,"nay":0},"R":{"yea":42,"nay":9},"I":{"yea":2,"nay":0}}}'::jsonb, 'https://www.senate.gov/legislative/LIS/roll_call_votes/vote1192/vote_119_2_00317.htm', 'U.S. Senate')
  ON CONFLICT (chamber, congress, session, roll_number) DO NOTHING;
  SELECT id INTO rc FROM vr_rollcalls WHERE chamber = 'senate' AND congress = 119 AND session = 2 AND roll_number = 317 LIMIT 1;
  IF rc IS NULL THEN RAISE EXCEPTION 'senate 119/2 roll 317 could not be read back after insert.'; END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    (rc, 'alsobrooks', 'not_voting', NULL),
    (rc, 'tammy_baldwin', 'yea', 'with_party'),
    (rc, 'banks', 'yea', 'with_party'),
    (rc, 'barrasso', 'nay', 'against_party'),
    (rc, 'bennet', 'yea', 'with_party'),
    (rc, 'blackburn', 'not_voting', NULL),
    (rc, 'blumenthal', 'yea', 'with_party'),
    (rc, 'blunt_rochester', 'yea', 'with_party'),
    (rc, 'booker', 'yea', 'with_party'),
    (rc, 'boozman', 'yea', 'with_party'),
    (rc, 'britt', 'yea', 'with_party'),
    (rc, 'sherrod_brown', 'yea', 'with_party'),
    (rc, 'ted_budd', 'yea', 'with_party'),
    (rc, 'cantwell', 'yea', 'with_party'),
    (rc, 'capito', 'yea', 'with_party'),
    (rc, 'cassidy', 'yea', 'with_party'),
    (rc, 'collins', 'yea', 'with_party'),
    (rc, 'coons', 'yea', 'with_party'),
    (rc, 'john_cornyn', 'yea', 'with_party'),
    (rc, 'cortez_masto', 'yea', 'with_party'),
    (rc, 'cotton', 'yea', 'with_party'),
    (rc, 'kevin_cramer', 'yea', 'with_party'),
    (rc, 'crapo', 'yea', 'with_party'),
    (rc, 'cruz', 'yea', 'with_party'),
    (rc, 'curtis', 'yea', 'with_party'),
    (rc, 'daines', 'yea', 'with_party'),
    (rc, 'duckworth', 'yea', 'with_party'),
    (rc, 'durbin', 'yea', 'with_party'),
    (rc, 'ernst', 'yea', 'with_party'),
    (rc, 'fetterman', 'yea', 'with_party'),
    (rc, 'deb_fischer', 'yea', 'with_party'),
    (rc, 'gallego', 'yea', 'with_party'),
    (rc, 'gillibrand', 'yea', 'with_party'),
    (rc, 'darline_graham', 'yea', 'with_party'),
    (rc, 'grassley', 'yea', 'with_party'),
    (rc, 'hagerty', 'yea', 'with_party'),
    (rc, 'maggie_hassan', 'yea', 'with_party'),
    (rc, 'hawley', 'yea', 'with_party'),
    (rc, 'heinrich', 'yea', 'with_party'),
    (rc, 'kevin_hern', 'yea', 'with_party'),
    (rc, 'hickenlooper', 'yea', 'with_party'),
    (rc, 'hirono', 'yea', 'with_party'),
    (rc, 'hoeven', 'yea', 'with_party'),
    (rc, 'hyde_smith', 'yea', 'with_party'),
    (rc, 'ron_johnson', 'nay', 'against_party'),
    (rc, 'jim_justice', 'yea', 'with_party'),
    (rc, 'kaine', 'yea', 'with_party'),
    (rc, 'mark_kelly', 'yea', 'with_party'),
    (rc, 'kennedy_john', 'nay', 'against_party'),
    (rc, 'andy_kim', 'yea', 'with_party'),
    (rc, 'angus_king', 'yea', 'with_party'),
    (rc, 'klobuchar', 'yea', 'with_party'),
    (rc, 'lankford', 'yea', 'with_party'),
    (rc, 'lee', 'nay', 'against_party'),
    (rc, 'lujan', 'yea', 'with_party'),
    (rc, 'lummis', 'nay', 'against_party'),
    (rc, 'markey', 'yea', 'with_party'),
    (rc, 'roger_marshall', 'yea', 'with_party'),
    (rc, 'mcconnell', 'yea', 'with_party'),
    (rc, 'mccormick', 'yea', 'with_party'),
    (rc, 'merkley', 'yea', 'with_party'),
    (rc, 'ashley_moody', 'nay', 'against_party'),
    (rc, 'jerry_moran', 'yea', 'with_party'),
    (rc, 'moreno', 'yea', 'with_party'),
    (rc, 'murkowski', 'yea', 'with_party'),
    (rc, 'chris_murphy', 'not_voting', NULL),
    (rc, 'murray', 'yea', 'with_party'),
    (rc, 'jon_ossoff', 'yea', 'with_party'),
    (rc, 'padilla', 'yea', 'with_party'),
    (rc, 'rand_paul', 'nay', 'against_party'),
    (rc, 'peters', 'yea', 'with_party'),
    (rc, 'reed', 'yea', 'with_party'),
    (rc, 'ricketts', 'yea', 'with_party'),
    (rc, 'risch', 'yea', 'with_party'),
    (rc, 'rosen', 'yea', 'with_party'),
    (rc, 'mike_rounds', 'yea', 'with_party'),
    (rc, 'sanders', 'yea', 'with_party'),
    (rc, 'schatz', 'yea', 'with_party'),
    (rc, 'schiff', 'yea', 'with_party'),
    (rc, 'schmitt', 'nay', 'against_party'),
    (rc, 'schumer', 'yea', 'with_party'),
    (rc, 'rick_scott', 'nay', 'against_party'),
    (rc, 'tim_scott', 'yea', 'with_party'),
    (rc, 'shaheen', 'yea', 'with_party'),
    (rc, 'sheehy', 'yea', 'with_party'),
    (rc, 'slotkin', 'yea', 'with_party'),
    (rc, 'tina_smith', 'yea', 'with_party'),
    (rc, 'dan_sullivan', 'yea', 'with_party'),
    (rc, 'thune', 'yea', 'with_party'),
    (rc, 'tillis', 'yea', 'with_party'),
    (rc, 'tommy_tuberville', 'yea', 'with_party'),
    (rc, 'van_hollen', 'yea', 'with_party'),
    (rc, 'warner', 'yea', 'with_party'),
    (rc, 'warnock', 'yea', 'with_party'),
    (rc, 'warren', 'yea', 'with_party'),
    (rc, 'welch', 'yea', 'with_party'),
    (rc, 'whitehouse', 'yea', 'with_party'),
    (rc, 'wicker', 'yea', 'with_party'),
    (rc, 'wyden', 'yea', 'with_party'),
    (rc, 'todd_young', 'yea', 'with_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;
END $$;
