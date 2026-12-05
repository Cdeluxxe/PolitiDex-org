-- ────────────────────────────────────────────────────────────────────────────
-- Key direction splits: Ukraine aid gets its own votes, econ_trade reads one way
-- ────────────────────────────────────────────────────────────────────────────
-- WHY. Parent matching (#1397, #1399) lets a narrow key borrow its broader key's
-- votes when it has none. Two pairs could not be linked because the broader key's
-- votes ran both ways:
--   · ukraine_policy names a country and carries no pole (_RD_NO_POLE), so the aid
--     bill and the amendment that bars the aid sit on it with the same tag. The
--     fix is to tag those three acts directly on ukraine_aid, by aid direction.
--   · econ_trade ("Use tariffs and trade rules to defend American manufacturing")
--     read tariff-imposing orders AND the two acts that end or challenge tariffs as
--     yea_supports. Federal wave F4 (20261018000000) flagged that contradiction on
--     S.J.Res. 37 and refused to promote it. This file flips both to yea_opposes.
--
-- WHAT IT DOES
--   1. Three vr_measure_issues rows on ukraine_aid, each is_primary = false:
--        H.R. 8035 (118th)  yea_supports  w100  emergency supplemental "to respond
--                                              to the situation in Ukraine"
--        H.R. 815  (118th)  yea_supports  w60   Division B, Ukraine Security
--                                              Supplemental Appropriations Act, 2024
--                                              (Public Law 118-50)
--        H.Amdt. 252 (119th) yea_opposes  w100  no FY2027 Defense funds for Ukraine
--                                              security assistance except embassy
--                                              security (Cong. Rec. H4998, 7/21/2026)
--   2. support_meaning on econ_trade flipped to yea_opposes, rationale rewritten:
--        S.J.Res. 37 (119th) — ends the emergency declared in E.O. 14193, the legal
--          basis for the duties on goods from Canada (govinfo BILLS-119sjres37is)
--        Oregon v. Trump (1:25-cv-00077) — the states' complaint asks the Court of
--          International Trade to declare the IEEPA tariff orders unlawful
--
-- WHAT IT DOES NOT DO. No roll call, position, weight or primary flag changes; no
-- other key moves. tariffs_authority keeps both acts at yea_supports (who sets
-- tariffs is its own question). ukraine_policy keeps its no-pole rows. Mirrors
-- db/vr-issue-seed.json (H.R. 8035, H.R. 815, S.J.Res. 37; H.Amdt. 252 and the
-- litigation row have no entry there, as before).
--
-- Idempotent: a missing measure raises a NOTICE and is skipped; an existing
-- (measure_id, issue_key) pair is not inserted twice; the flips match only rows
-- still reading yea_supports.
--
-- pack-generation: derived — every row that changes moves mappingVersion() in
--   netlify/lib/vr-pack.ts, so member packs built on the old mapping retire.

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 118 AND number = 'H.R. 8035'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'ukraine_aid: vr_measures H.R. 8035 (118th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'ukraine_aid') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'ukraine_aid', 100, false, 'yea_supports',
       'The bill''s own subject is more U.S. aid to Ukraine: emergency supplemental appropriations "to respond to the situation in Ukraine," including money for the Ukraine Security Assistance Initiative. A yea votes to send that aid.',
       'https://www.congress.gov/bill/118th-congress/house-bill/8035');
  END IF;
END $$;

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 118 AND number = 'H.R. 815'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'ukraine_aid: vr_measures H.R. 815 (118th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'ukraine_aid') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'ukraine_aid', 60, false, 'yea_supports',
       'Division B, the Ukraine Security Supplemental Appropriations Act, 2024, sends more U.S. aid to Ukraine, including Ukraine Security Assistance Initiative funds. The package became Public Law 118-50. A yea votes for the package that carries the aid; weighted below H.R. 8035 because four other divisions ride with it.',
       'https://www.govinfo.gov/content/pkg/PLAW-118publ50/html/PLAW-118publ50.htm');
  END IF;
END $$;

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'amendment' AND chamber = 'house' AND congress = 119 AND number = 'H.Amdt. 252'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'ukraine_aid: vr_measures H.Amdt. 252 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'ukraine_aid') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'ukraine_aid', 100, false, 'yea_opposes',
       'The amendment says no fiscal year 2027 Defense Department funds may be used for Ukraine security assistance other than security at the U.S. embassy in Ukraine (Congressional Record, July 21, 2026, page H4998). A yea votes to stop that aid, so it is read against further aid. It failed 76-350.',
       'https://www.congress.gov/amendment/119th-congress/house-amendment/252');
  END IF;
END $$;

UPDATE vr_measure_issues
   SET support_meaning = 'yea_opposes',
       rationale = 'The resolution ends the national emergency declared in Executive Order 14193, the legal basis for the duties on goods from Canada. A yea votes to remove those tariffs, so it is read against using tariffs here. Who gets to set tariffs is read on its own key, tariffs_authority.'
 WHERE issue_key = 'econ_trade'
   AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE number = 'S.J.Res. 37' AND congress = 119 AND chamber = 'senate');

UPDATE vr_measure_issues
   SET support_meaning = 'yea_opposes',
       rationale = 'The states'' complaint asks the Court of International Trade to declare the IEEPA tariff orders unlawful and to stop their enforcement. Joining the suit works against those tariffs, so it is read against using tariffs here. Who gets to set tariffs is read on its own key, tariffs_authority.'
 WHERE issue_key = 'econ_trade'
   AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE number = 'Oregon v. Trump (1:25-cv-00077)' AND measure_type = 'litigation');
