-- ────────────────────────────────────────────────────────────────────────────
-- Data center keys, batch 4 (Dec 2026): H.R. 9340 House votes, plus more bills on datacenter_water, datacenter_power, datacenter_growth and gov_transparency
-- ────────────────────────────────────────────────────────────────────────────
-- MERGE ORDER. This is migration 20270101001032. Main's highest is 001031 (data center batch 3, #1626). A migration
-- that sorts before one already applied makes the Netlify preview fail; renumber this one if main moves past it.
--
-- WHAT IT ADDS. No new keys. 14 introduced 119th Congress bills that are not on file get a vr_measures row (no roll
-- call, no position, no sponsor_id, no sponsorship row), as in 20270101001024 and 20270101001031, with 23 mapping rows.
-- It also adds the member votes of House roll 312 on H.R. 9340 (Ratepayer Protection Act), which 20270101001031
-- mapped to datacenter_power at 70 without its votes. No scoring, threshold, ground-truth, Evidence Locker or publish
-- rule changes.
--
-- DIRECTION (issue-map.js family comment). On datacenter_water and datacenter_power the chip states the protective
-- position, so yea_supports = a guardrail. On datacenter_growth, yea_supports = welcome the investment, so a ban, a
-- limit on federal money or a hurdle to building is yea_opposes. On gov_transparency, yea_supports = more disclosure.
--
-- THE SOURCE. GovInfo introduced text of each bill, read Dec 13, 2026; source_url is that text. Roll 312 is read
-- from https://clerk.house.gov/evs/2026/roll312.xml (Sep 16, 2026, 6:53 PM Eastern, On Motion to Suspend the Rules
-- and Pass, as Amended, Passed 417-3, 2/3 required): 432 voters, 431 linked to the roster; not linked: Blair (B001328).
-- A member the roster does not hold is counted in the totals and gets no row.
--
-- ROLL CALLS. House roll 312 is the vote that passed the bill, so it is typed 'passage'. Senate roll 254 (Sep 30, 2026,
-- On Cloture on the Motion to Proceed H.R. 9340, rejected 57-43, 3/5 required) is NOT added: db/vr-ingest-runbook.md
-- rule 8 keeps cloture and motion-to-proceed votes out because they say nothing about whether a member supports what
-- a bill does, and the repo has applied that to failed cloture votes before (scripts/vr-build-elections-vote-seed.mjs).
--
-- COLT'S CALLS applied: large-load wording scores on datacenter_power (H.R. 7066, H.R. 9419); study, survey and guidance
-- bills score low (30); H.R. 9340 stays at 70. S. 5889 (1-year moratorium) still has no text on GovInfo and no text
-- version in its bill status record, and is skipped again.
--
-- CLOSE CALLS (each is also named in its own rationale): H.R. 9340's 417-3 margin is below the near-unanimity bar in
-- the runbook (rule 11), but it is ingested as asked; H.R. 7066 and H.R. 9419 at 70 (consider standards, like H.R. 9340,
-- while S. 5028 and H.R. 10322 have the same mechanics at 100); H.R. 10950 power at 60; H.R. 9777 water at 80 and no
-- growth row; the growth Opposes rows on H.R. 10465, H.R. 10169, H.R. 10119 and H.R. 10976 (30-40).
--
-- GRADE IMPACT (information only). The only row here with a vote on file is H.R. 9340: the __LINKED__ roster members
-- on House roll 312 now read on datacenter_power at weight 70 (a yea reads Supports, a nay Opposes, a non-vote
-- is not counted). Every other new row is on an introduced bill with no vote, so no score moves from it. The size of
-- each change was not computed (no database access from the box).
--
-- Idempotent: an existing (measure_id, issue_key) pair is not inserted twice; the roll call and member votes are
-- ON CONFLICT DO NOTHING, so a roll the nightly ingest already stored is not duplicated.
-- pack-generation: derived — every inserted row moves mappingVersion() in netlify/lib/vr-pack.ts.

-- H.R. 9340 · 119th · House roll 312 (passage, 417-3) — member votes; the datacenter_power row is already on file from 20270101001031
DO $$
DECLARE m_id integer; rc integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9340'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN RAISE EXCEPTION 'data center batch 4: vr_measures H.R. 9340 (119th) not on file; 20270101001031 creates it.'; END IF;
  -- house 119/2 roll 312 · 2026-09-16 · On Motion to Suspend the Rules and Pass, as Amended · Passed (417-3) · 432 voters, 431 linked to the roster
  INSERT INTO vr_rollcalls (measure_id, chamber, congress, session, roll_number, vote_date, question, action_type, result, required_majority, totals, source_url, source_label)
  VALUES (m_id, 'house', 119, 2, 312, TIMESTAMPTZ '2026-09-16T18:53:00-04:00', 'On Motion to Suspend the Rules and Pass, as Amended H.R. 9340', 'passage', 'Passed (417-3)', 'two_thirds', '{"yea":417,"nay":3,"present":0,"notVoting":12,"byParty":{"D":{"yea":206,"nay":3},"R":{"yea":210,"nay":0},"I":{"yea":1,"nay":0}}}'::jsonb, 'https://clerk.house.gov/evs/2026/roll312.xml', 'U.S. House Clerk')
  ON CONFLICT (chamber, congress, session, roll_number) DO NOTHING;
  SELECT id INTO rc FROM vr_rollcalls WHERE chamber = 'house' AND congress = 119 AND session = 2 AND roll_number = 312 LIMIT 1;
  IF rc IS NULL THEN RAISE EXCEPTION 'house 119/2 roll 312 could not be read back after insert.'; END IF;
  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES
    (rc, 'alma_adams', 'yea', 'with_party'),
    (rc, 'robert_aderholt', 'yea', 'with_party'),
    (rc, 'aguilar', 'yea', 'with_party'),
    (rc, 'mark_alford', 'yea', 'with_party'),
    (rc, 'rick_allen', 'yea', 'with_party'),
    (rc, 'gabe_amo', 'yea', 'with_party'),
    (rc, 'mark_amodei', 'yea', 'with_party'),
    (rc, 'yassamin_ansari', 'yea', 'with_party'),
    (rc, 'arrington', 'yea', 'with_party'),
    (rc, 'jake_auchincloss', 'yea', 'with_party'),
    (rc, 'brian_babin', 'yea', 'with_party'),
    (rc, 'don_bacon', 'yea', 'with_party'),
    (rc, 'james_baird', 'yea', 'with_party'),
    (rc, 'troy_balderson', 'yea', 'with_party'),
    (rc, 'becca_balint', 'yea', 'with_party'),
    (rc, 'andy_barr', 'yea', 'with_party'),
    (rc, 'nanette_barragan', 'yea', 'with_party'),
    (rc, 'tom_barrett', 'yea', 'with_party'),
    (rc, 'michael_baumgartner', 'yea', 'with_party'),
    (rc, 'aaron_bean', 'yea', 'with_party'),
    (rc, 'joyce_beatty', 'yea', 'with_party'),
    (rc, 'nicholas_begich', 'yea', 'with_party'),
    (rc, 'wesley_bell', 'yea', 'with_party'),
    (rc, 'cliff_bentz', 'yea', 'with_party'),
    (rc, 'ami_bera', 'yea', 'with_party'),
    (rc, 'jack_bergman', 'yea', 'with_party'),
    (rc, 'donald_beyer', 'yea', 'with_party'),
    (rc, 'stephanie_bice', 'yea', 'with_party'),
    (rc, 'andy_biggs', 'not_voting', NULL),
    (rc, 'sheri_biggs', 'yea', 'with_party'),
    (rc, 'gus_bilirakis', 'yea', 'with_party'),
    (rc, 'sanford_bishop', 'yea', 'with_party'),
    (rc, 'boebert', 'yea', 'with_party'),
    (rc, 'suzanne_bonamici', 'yea', 'with_party'),
    (rc, 'mike_bost', 'yea', 'with_party'),
    (rc, 'brendan_boyle', 'not_voting', NULL),
    (rc, 'josh_brecheen', 'yea', 'with_party'),
    (rc, 'rob_bresnahan', 'yea', 'with_party'),
    (rc, 'shontel_brown', 'yea', 'with_party'),
    (rc, 'julia_brownley', 'yea', 'with_party'),
    (rc, 'vern_buchanan', 'not_voting', NULL),
    (rc, 'nicole_nikki_budzinski', 'yea', 'with_party'),
    (rc, 'tim_burchett', 'yea', 'with_party'),
    (rc, 'eric_burlison', 'yea', 'with_party'),
    (rc, 'janelle_bynum', 'yea', 'with_party'),
    (rc, 'ken_calvert', 'yea', 'with_party'),
    (rc, 'kat_cammack', 'yea', 'with_party'),
    (rc, 'salud_carbajal', 'yea', 'with_party'),
    (rc, 'mike_carey', 'yea', 'with_party'),
    (rc, 'andre_carson', 'yea', 'with_party'),
    (rc, 'buddy_carter', 'yea', 'with_party'),
    (rc, 'troy_carter', 'yea', 'with_party'),
    (rc, 'john_carter', 'yea', 'with_party'),
    (rc, 'casar', 'yea', 'with_party'),
    (rc, 'ed_case', 'yea', 'with_party'),
    (rc, 'sean_casten', 'yea', 'with_party'),
    (rc, 'kathy_castor', 'yea', 'with_party'),
    (rc, 'joaquin_castro', 'yea', 'with_party'),
    (rc, 'judy_chu', 'yea', 'with_party'),
    (rc, 'juan_ciscomani', 'yea', 'with_party'),
    (rc, 'gilbert_cisneros', 'yea', 'with_party'),
    (rc, 'kclark', 'yea', 'with_party'),
    (rc, 'yvette_clarke', 'yea', 'with_party'),
    (rc, 'emanuel_cleaver', 'yea', 'with_party'),
    (rc, 'ben_cline', 'yea', 'with_party'),
    (rc, 'michael_cloud', 'yea', 'with_party'),
    (rc, 'clyburn', 'yea', 'with_party'),
    (rc, 'andrew_clyde', 'yea', 'with_party'),
    (rc, 'steve_cohen', 'yea', 'with_party'),
    (rc, 'tom_cole', 'yea', 'with_party'),
    (rc, 'mike_collins', 'yea', 'with_party'),
    (rc, 'comer', 'yea', 'with_party'),
    (rc, 'herbert_conaway', 'yea', 'with_party'),
    (rc, 'j_correa', 'yea', 'with_party'),
    (rc, 'jim_costa', 'yea', 'with_party'),
    (rc, 'joe_courtney', 'yea', 'with_party'),
    (rc, 'angie_craig', 'yea', 'with_party'),
    (rc, 'eli_crane', 'yea', 'with_party'),
    (rc, 'jeff_crank', 'yea', 'with_party'),
    (rc, 'rick_crawford', 'yea', 'with_party'),
    (rc, 'dan_crenshaw', 'yea', 'with_party'),
    (rc, 'crockett', 'yea', 'with_party'),
    (rc, 'jason_crow', 'yea', 'with_party'),
    (rc, 'henry_cuellar', 'yea', 'with_party'),
    (rc, 'sharice_davids', 'yea', 'with_party'),
    (rc, 'warren_davidson', 'yea', 'with_party'),
    (rc, 'danny_davis', 'yea', 'with_party'),
    (rc, 'don_davis', 'yea', 'with_party'),
    (rc, 'monica_de_la_cruz', 'yea', 'with_party'),
    (rc, 'madeleine_dean', 'yea', 'with_party'),
    (rc, 'diana_degette', 'yea', 'with_party'),
    (rc, 'delauro', 'yea', 'with_party'),
    (rc, 'delbene', 'yea', 'with_party'),
    (rc, 'chris_deluzio', 'yea', 'with_party'),
    (rc, 'mark_desaulnier', 'yea', 'with_party'),
    (rc, 'scott_desjarlais', 'yea', 'with_party'),
    (rc, 'maxine_dexter', 'yea', 'with_party'),
    (rc, 'mario_diaz_balart', 'yea', 'with_party'),
    (rc, 'debbie_dingell', 'yea', 'with_party'),
    (rc, 'lloyd_doggett', 'yea', 'with_party'),
    (rc, 'donalds', 'yea', 'with_party'),
    (rc, 'troy_downing', 'yea', 'with_party'),
    (rc, 'neal_dunn', 'not_voting', NULL),
    (rc, 'charles_chuck_edwards', 'yea', 'with_party'),
    (rc, 'sarah_elfreth', 'yea', 'with_party'),
    (rc, 'jake_ellzey', 'yea', 'with_party'),
    (rc, 'emmer', 'yea', 'with_party'),
    (rc, 'veronica_escobar', 'yea', 'with_party'),
    (rc, 'adriano_espaillat', 'yea', 'with_party'),
    (rc, 'ron_estes', 'yea', 'with_party'),
    (rc, 'gabe_evans', 'yea', 'with_party'),
    (rc, 'dwight_evans', 'yea', 'with_party'),
    (rc, 'mike_ezell', 'yea', 'with_party'),
    (rc, 'pat_fallon', 'yea', 'with_party'),
    (rc, 'julie_fedorchak', 'yea', 'with_party'),
    (rc, 'randy_feenstra', 'yea', 'with_party'),
    (rc, 'cleo_fields', 'yea', 'with_party'),
    (rc, 'shomari_figures', 'yea', 'with_party'),
    (rc, 'rfine', 'yea', 'with_party'),
    (rc, 'brad_finstad', 'yea', 'with_party'),
    (rc, 'michelle_fischbach', 'yea', 'with_party'),
    (rc, 'scott_fitzgerald', 'yea', 'with_party'),
    (rc, 'fitzpatrick', 'yea', 'with_party'),
    (rc, 'chuck_fleischmann', 'yea', 'with_party'),
    (rc, 'lizzie_fletcher', 'yea', 'with_party'),
    (rc, 'mike_flood', 'yea', 'with_party'),
    (rc, 'vince_fong', 'yea', 'with_party'),
    (rc, 'bill_foster', 'yea', 'with_party'),
    (rc, 'valerie_foushee', 'yea', 'with_party'),
    (rc, 'foxx', 'yea', 'with_party'),
    (rc, 'lois_frankel', 'yea', 'with_party'),
    (rc, 'c_franklin', 'yea', 'with_party'),
    (rc, 'laura_friedman', 'yea', 'with_party'),
    (rc, 'maxwell_frost', 'yea', 'with_party'),
    (rc, 'russell_fry', 'yea', 'with_party'),
    (rc, 'russ_fulcher', 'yea', 'with_party'),
    (rc, 'clay_fuller', 'yea', 'with_party'),
    (rc, 'james_gallagher', 'yea', 'with_party'),
    (rc, 'john_garamendi', 'not_voting', NULL),
    (rc, 'garbarino', 'yea', 'with_party'),
    (rc, 'robert_garcia', 'yea', 'with_party'),
    (rc, 'chuy_garcia', 'yea', 'with_party'),
    (rc, 'sylvia_garcia', 'yea', 'with_party'),
    (rc, 'brandon_gill', 'yea', 'with_party'),
    (rc, 'laura_gillen', 'yea', 'with_party'),
    (rc, 'carlos_gimenez', 'yea', 'with_party'),
    (rc, 'jared_golden', 'yea', 'with_party'),
    (rc, 'dan_goldman', 'yea', 'with_party'),
    (rc, 'craig_goldman', 'yea', 'with_party'),
    (rc, 'jimmy_gomez', 'yea', 'with_party'),
    (rc, 'vicente_gonzalez', 'yea', 'with_party'),
    (rc, 'lance_gooden', 'yea', 'with_party'),
    (rc, 'maggie_goodlander', 'yea', 'with_party'),
    (rc, 'paul_gosar', 'yea', 'with_party'),
    (rc, 'josh_gottheimer', 'yea', 'with_party'),
    (rc, 'sam_graves', 'yea', 'with_party'),
    (rc, 'adam_gray', 'yea', 'with_party'),
    (rc, 'al_green', 'yea', 'with_party'),
    (rc, 'h_griffith', 'yea', 'with_party'),
    (rc, 'adelita_grijalva', 'yea', 'with_party'),
    (rc, 'glenn_grothman', 'yea', 'with_party'),
    (rc, 'michael_guest', 'yea', 'with_party'),
    (rc, 'guthrie', 'yea', 'with_party'),
    (rc, 'harriet_hageman', 'yea', 'with_party'),
    (rc, 'abraham_hamadeh', 'yea', 'with_party'),
    (rc, 'josh_harder', 'yea', 'with_party'),
    (rc, 'mike_haridopolos', 'yea', 'with_party'),
    (rc, 'pat_harrigan', 'yea', 'with_party'),
    (rc, 'andy_harris', 'yea', 'with_party'),
    (rc, 'mark_harris', 'yea', 'with_party'),
    (rc, 'diana_harshbarger', 'yea', 'with_party'),
    (rc, 'jahana_hayes', 'yea', 'with_party'),
    (rc, 'kevin_hern', 'yea', 'with_party'),
    (rc, 'clay_higgins', 'yea', 'with_party'),
    (rc, 'french_hill', 'yea', 'with_party'),
    (rc, 'jim_himes', 'yea', 'with_party'),
    (rc, 'ashley_hinson', 'yea', 'with_party'),
    (rc, 'steven_horsford', 'yea', 'with_party'),
    (rc, 'erin_houchin', 'yea', 'with_party'),
    (rc, 'chrissy_houlahan', 'yea', 'with_party'),
    (rc, 'steny_hoyer', 'yea', 'with_party'),
    (rc, 'valerie_hoyle', 'yea', 'with_party'),
    (rc, 'hudson', 'yea', 'with_party'),
    (rc, 'jared_huffman', 'yea', 'with_party'),
    (rc, 'bill_huizenga', 'yea', 'with_party'),
    (rc, 'wesley_hunt', 'yea', 'with_party'),
    (rc, 'jeff_hurd', 'yea', 'with_party'),
    (rc, 'darrell_issa', 'yea', 'with_party'),
    (rc, 'glenn_ivey', 'yea', 'with_party'),
    (rc, 'brian_jack', 'yea', 'with_party'),
    (rc, 'jonathan_jackson', 'yea', 'with_party'),
    (rc, 'ronny_jackson', 'yea', 'with_party'),
    (rc, 'sara_jacobs', 'yea', 'with_party'),
    (rc, 'john_james', 'yea', 'with_party'),
    (rc, 'jayapal', 'yea', 'with_party'),
    (rc, 'jeffries', 'yea', 'with_party'),
    (rc, 'hank_johnson', 'yea', 'with_party'),
    (rc, 'dusty_johnson', 'yea', 'with_party'),
    (rc, 'julie_johnson', 'yea', 'with_party'),
    (rc, 'jim_jordan', 'yea', 'with_party'),
    (rc, 'david_joyce', 'yea', 'with_party'),
    (rc, 'john_joyce', 'yea', 'with_party'),
    (rc, 'sydney_kamlager_dove', 'yea', 'with_party'),
    (rc, 'marcy_kaptur', 'yea', 'with_party'),
    (rc, 'thomas_kean', 'yea', 'with_party'),
    (rc, 'william_keating', 'yea', 'with_party'),
    (rc, 'robin_kelly', 'yea', 'with_party'),
    (rc, 'trent_kelly', 'yea', 'with_party'),
    (rc, 'mike_kelly', 'yea', 'with_party'),
    (rc, 'timothy_kennedy', 'yea', 'with_party'),
    (rc, 'kennedy', 'yea', 'with_party'),
    (rc, 'khanna', 'yea', 'with_party'),
    (rc, 'jennifer_kiggans', 'yea', 'with_party'),
    (rc, 'kevin_kiley', 'yea', 'with_party'),
    (rc, 'young_kim', 'yea', 'with_party'),
    (rc, 'brad_knott', 'yea', 'with_party'),
    (rc, 'raja_krishnamoorthi', 'yea', 'with_party'),
    (rc, 'david_kustoff', 'yea', 'with_party'),
    (rc, 'darin_lahood', 'yea', 'with_party'),
    (rc, 'nicolas_lalota', 'yea', 'with_party'),
    (rc, 'greg_landsman', 'yea', 'with_party'),
    (rc, 'nicholas_langworthy', 'yea', 'with_party'),
    (rc, 'rick_larsen', 'yea', 'with_party'),
    (rc, 'john_larson', 'yea', 'with_party'),
    (rc, 'george_latimer', 'yea', 'with_party'),
    (rc, 'robert_latta', 'yea', 'with_party'),
    (rc, 'mike_lawler', 'yea', 'with_party'),
    (rc, 'laurel_lee', 'yea', 'with_party'),
    (rc, 'susie_lee', 'yea', 'with_party'),
    (rc, 'summer_lee', 'nay', 'against_party'),
    (rc, 'teresa_leger_fernandez', 'not_voting', NULL),
    (rc, 'julia_letlow', 'yea', 'with_party'),
    (rc, 'mike_levin', 'yea', 'with_party'),
    (rc, 'sam_liccardo', 'yea', 'with_party'),
    (rc, 'ted_lieu', 'yea', 'with_party'),
    (rc, 'zoe_lofgren', 'yea', 'with_party'),
    (rc, 'barry_loudermilk', 'yea', 'with_party'),
    (rc, 'frank_lucas', 'yea', 'with_party'),
    (rc, 'luna', 'yea', 'with_party'),
    (rc, 'morgan_luttrell', 'yea', 'with_party'),
    (rc, 'stephen_lynch', 'yea', 'with_party'),
    (rc, 'nancy_mace', 'yea', 'with_party'),
    (rc, 'ryan_mackenzie', 'yea', 'with_party'),
    (rc, 'seth_magaziner', 'yea', 'with_party'),
    (rc, 'nicole_malliotakis', 'yea', 'with_party'),
    (rc, 'maloy', 'yea', 'with_party'),
    (rc, 'tracey_mann', 'yea', 'with_party'),
    (rc, 'john_mannion', 'yea', 'with_party'),
    (rc, 'massie', 'yea', 'with_party'),
    (rc, 'brian_mast', 'yea', 'with_party'),
    (rc, 'doris_matsui', 'yea', 'with_party'),
    (rc, 'lucy_mcbath', 'yea', 'with_party'),
    (rc, 'sarah_mcbride', 'yea', 'with_party'),
    (rc, 'michael_mccaul', 'yea', 'with_party'),
    (rc, 'mcclain', 'yea', 'with_party'),
    (rc, 'april_mcclain_delaney', 'yea', 'with_party'),
    (rc, 'jennifer_mcclellan', 'yea', 'with_party'),
    (rc, 'tom_mcclintock', 'yea', 'with_party'),
    (rc, 'betty_mccollum', 'yea', 'with_party'),
    (rc, 'rich_mccormick', 'yea', 'with_party'),
    (rc, 'kristen_mcdonald_rivet', 'yea', 'with_party'),
    (rc, 'addison_mcdowell', 'yea', 'with_party'),
    (rc, 'morgan_mcgarvey', 'yea', 'with_party'),
    (rc, 'jim_mcgovern', 'yea', 'with_party'),
    (rc, 'john_mcguire', 'yea', 'with_party'),
    (rc, 'lamonica_mciver', 'yea', 'with_party'),
    (rc, 'meeks', 'yea', 'with_party'),
    (rc, 'analilia_mejia', 'yea', 'with_party'),
    (rc, 'christian_menefee', 'yea', 'with_party'),
    (rc, 'robert_menendez', 'yea', 'with_party'),
    (rc, 'grace_meng', 'yea', 'with_party'),
    (rc, 'mark_messmer', 'yea', 'with_party'),
    (rc, 'daniel_meuser', 'yea', 'with_party'),
    (rc, 'kweisi_mfume', 'yea', 'with_party'),
    (rc, 'mary_miller', 'yea', 'with_party'),
    (rc, 'max_miller', 'yea', 'with_party'),
    (rc, 'carol_miller', 'yea', 'with_party'),
    (rc, 'mariannette_miller_meeks', 'yea', 'with_party'),
    (rc, 'cory_mills', 'not_voting', NULL),
    (rc, 'dave_min', 'yea', 'with_party'),
    (rc, 'john_moolenaar', 'yea', 'with_party'),
    (rc, 'barry_moore', 'yea', 'with_party'),
    (rc, 'tim_moore', 'yea', 'with_party'),
    (rc, 'bmoore', 'yea', 'with_party'),
    (rc, 'gwen_moore', 'yea', 'with_party'),
    (rc, 'riley_moore', 'yea', 'with_party'),
    (rc, 'nathaniel_moran', 'yea', 'with_party'),
    (rc, 'joseph_morelle', 'yea', 'with_party'),
    (rc, 'kelly_morrison', 'yea', 'with_party'),
    (rc, 'jared_moskowitz', 'yea', 'with_party'),
    (rc, 'seth_moulton', 'yea', 'with_party'),
    (rc, 'frank_mrvan', 'yea', 'with_party'),
    (rc, 'kevin_mullin', 'yea', 'with_party'),
    (rc, 'gregory_murphy', 'yea', 'with_party'),
    (rc, 'nadler', 'yea', 'with_party'),
    (rc, 'neal', 'yea', 'with_party'),
    (rc, 'neguse', 'yea', 'with_party'),
    (rc, 'troy_nehls', 'yea', 'with_party'),
    (rc, 'dan_newhouse', 'yea', 'with_party'),
    (rc, 'donald_norcross', 'yea', 'with_party'),
    (rc, 'ralph_norman', 'yea', 'with_party'),
    (rc, 'zach_nunn', 'yea', 'with_party'),
    (rc, 'jay_obernolte', 'yea', 'with_party'),
    (rc, 'aoc', 'yea', 'with_party'),
    (rc, 'andrew_ogles', 'yea', 'with_party'),
    (rc, 'johnny_olszewski', 'yea', 'with_party'),
    (rc, 'omar', 'yea', 'with_party'),
    (rc, 'robert_onder', 'yea', 'with_party'),
    (rc, 'owens', 'yea', 'with_party'),
    (rc, 'pallone', 'yea', 'with_party'),
    (rc, 'gary_palmer', 'yea', 'with_party'),
    (rc, 'jimmy_panetta', 'yea', 'with_party'),
    (rc, 'chris_pappas', 'yea', 'with_party'),
    (rc, 'jimmy_patronis', 'yea', 'with_party'),
    (rc, 'nancy_pelosi', 'yea', 'with_party'),
    (rc, 'marie_gluesenkamp_perez', 'yea', 'with_party'),
    (rc, 'scott_perry', 'yea', 'with_party'),
    (rc, 'scott_peters', 'not_voting', NULL),
    (rc, 'brittany_pettersen', 'yea', 'with_party'),
    (rc, 'pfluger', 'yea', 'with_party'),
    (rc, 'chellie_pingree', 'yea', 'with_party'),
    (rc, 'mark_pocan', 'yea', 'with_party'),
    (rc, 'nellie_pou', 'yea', 'with_party'),
    (rc, 'ayanna_pressley', 'yea', 'with_party'),
    (rc, 'mike_quigley', 'yea', 'with_party'),
    (rc, 'delia_ramirez', 'nay', 'against_party'),
    (rc, 'emily_randall', 'yea', 'with_party'),
    (rc, 'raskin', 'yea', 'with_party'),
    (rc, 'guy_reschenthaler', 'yea', 'with_party'),
    (rc, 'josh_riley', 'yea', 'with_party'),
    (rc, 'luz_rivas', 'yea', 'with_party'),
    (rc, 'mike_rogers_al', 'yea', 'with_party'),
    (rc, 'hal_rogers', 'yea', 'with_party'),
    (rc, 'john_rose', 'yea', 'with_party'),
    (rc, 'deborah_ross', 'yea', 'with_party'),
    (rc, 'david_rouzer', 'yea', 'with_party'),
    (rc, 'chip_roy', 'yea', 'with_party'),
    (rc, 'raul_ruiz', 'yea', 'with_party'),
    (rc, 'michael_rulli', 'yea', 'with_party'),
    (rc, 'john_rutherford', 'yea', 'with_party'),
    (rc, 'patrick_ryan', 'yea', 'with_party'),
    (rc, 'maria_salazar', 'not_voting', NULL),
    (rc, 'andrea_salinas', 'yea', 'with_party'),
    (rc, 'linda_sanchez', 'yea', 'with_party'),
    (rc, 'scalise', 'yea', 'with_party'),
    (rc, 'mary_scanlon', 'yea', 'with_party'),
    (rc, 'jan_schakowsky', 'yea', 'with_party'),
    (rc, 'derek_schmidt', 'yea', 'with_party'),
    (rc, 'brad_schneider', 'yea', 'with_party'),
    (rc, 'hillary_scholten', 'yea', 'with_party'),
    (rc, 'kim_schrier', 'yea', 'with_party'),
    (rc, 'david_schweikert', 'yea', 'with_party'),
    (rc, 'bobby_scott', 'yea', 'with_party'),
    (rc, 'austin_scott', 'yea', 'with_party'),
    (rc, 'keith_self', 'yea', 'with_party'),
    (rc, 'pete_sessions', 'yea', 'with_party'),
    (rc, 'terri_sewell', 'yea', 'with_party'),
    (rc, 'brad_sherman', 'yea', 'with_party'),
    (rc, 'jefferson_shreve', 'yea', 'with_party'),
    (rc, 'lateefah_simon', 'yea', 'with_party'),
    (rc, 'mike_simpson', 'yea', 'with_party'),
    (rc, 'jason_smith', 'yea', 'with_party'),
    (rc, 'adrian_smith', 'yea', 'with_party'),
    (rc, 'chris_smith', 'yea', 'with_party'),
    (rc, 'adam_smith', 'not_voting', NULL),
    (rc, 'lloyd_smucker', 'yea', 'with_party'),
    (rc, 'eric_sorensen', 'yea', 'with_party'),
    (rc, 'darren_soto', 'yea', 'with_party'),
    (rc, 'victoria_spartz', 'yea', 'with_party'),
    (rc, 'melanie_stansbury', 'yea', 'with_party'),
    (rc, 'greg_stanton', 'yea', 'with_party'),
    (rc, 'pete_stauber', 'yea', 'with_party'),
    (rc, 'stefanik', 'yea', 'with_party'),
    (rc, 'bryan_steil', 'yea', 'with_party'),
    (rc, 'w_steube', 'yea', 'with_party'),
    (rc, 'haley_stevens', 'yea', 'with_party'),
    (rc, 'marilyn_strickland', 'yea', 'with_party'),
    (rc, 'dale_strong', 'yea', 'with_party'),
    (rc, 'marlin_stutzman', 'yea', 'with_party'),
    (rc, 'suhas_subramanyam', 'yea', 'with_party'),
    (rc, 'tom_suozzi', 'yea', 'with_party'),
    (rc, 'emilia_sykes', 'yea', 'with_party'),
    (rc, 'takano', 'yea', 'with_party'),
    (rc, 'david_taylor', 'yea', 'with_party'),
    (rc, 'claudia_tenney', 'yea', 'with_party'),
    (rc, 'shri_thanedar', 'yea', 'with_party'),
    (rc, 'mike_thompson', 'yea', 'with_party'),
    (rc, 'bennie_thompson', 'yea', 'with_party'),
    (rc, 'glenn_thompson', 'yea', 'with_party'),
    (rc, 'thomas_tiffany', 'not_voting', NULL),
    (rc, 'william_timmons', 'yea', 'with_party'),
    (rc, 'dina_titus', 'yea', 'with_party'),
    (rc, 'tlaib', 'nay', 'against_party'),
    (rc, 'jill_tokuda', 'yea', 'with_party'),
    (rc, 'paul_tonko', 'yea', 'with_party'),
    (rc, 'norma_torres', 'yea', 'with_party'),
    (rc, 'torres', 'yea', 'with_party'),
    (rc, 'lori_trahan', 'yea', 'with_party'),
    (rc, 'derek_tran', 'yea', 'with_party'),
    (rc, 'michael_turner', 'yea', 'with_party'),
    (rc, 'lauren_underwood', 'yea', 'with_party'),
    (rc, 'david_valadao', 'yea', 'with_party'),
    (rc, 'jefferson_van_drew', 'yea', 'with_party'),
    (rc, 'beth_van_duyne', 'yea', 'with_party'),
    (rc, 'matt_van_epps', 'yea', 'with_party'),
    (rc, 'derrick_van_orden', 'yea', 'with_party'),
    (rc, 'juan_vargas', 'yea', 'with_party'),
    (rc, 'gabe_vasquez', 'yea', 'with_party'),
    (rc, 'marc_veasey', 'yea', 'with_party'),
    (rc, 'nydia_velazquez', 'yea', 'with_party'),
    (rc, 'eugene_vindman', 'yea', 'with_party'),
    (rc, 'ann_wagner', 'yea', 'with_party'),
    (rc, 'aisha_wahab', 'yea', 'with_party'),
    (rc, 'walberg', 'yea', 'with_party'),
    (rc, 'james_walkinshaw', 'yea', 'with_party'),
    (rc, 'debbie_wasserman_schultz', 'yea', 'with_party'),
    (rc, 'maxine_waters', 'yea', 'with_party'),
    (rc, 'bonnie_watson_coleman', 'yea', 'with_party'),
    (rc, 'randy_weber', 'yea', 'with_party'),
    (rc, 'daniel_webster', 'yea', 'with_party'),
    (rc, 'bruce_westerman', 'yea', 'with_party'),
    (rc, 'george_whitesides', 'yea', 'with_party'),
    (rc, 'tony_wied', 'yea', 'with_party'),
    (rc, 'nikema_williams', 'yea', 'with_party'),
    (rc, 'roger_williams', 'yea', 'with_party'),
    (rc, 'frederica_wilson', 'yea', 'with_party'),
    (rc, 'joe_wilson', 'yea', 'with_party'),
    (rc, 'robert_wittman', 'yea', 'with_party'),
    (rc, 'steve_womack', 'not_voting', NULL),
    (rc, 'rudy_yakym', 'yea', 'with_party'),
    (rc, 'ryan_zinke', 'yea', 'with_party')
  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;
END $$;

-- H.R. 10950 · 119th · datacenter_water, datacenter_power, gov_transparency
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10950'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10950', 'Data Center Oversight Act',
      'Data Center Oversight Act', 'Would make sponsors of data centers of 20 megawatts or more file public statements on ownership, grid costs, power and water use, and secrecy deals.', DATE '2026-10-29', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10950', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10950', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10950.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10950ih/html/BILLS-119hr10950ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 80, true, 'yea_supports', 'Introduced text, Sec. 2(a), (b)(5) and Sec. 3: the sponsor of a data center of 20 megawatts or more (Sec. 4(7)) must file a statement before building, after opening and every year for 10 years, giving the source of all water it withdraws, the volume it withdraws, consumes and discharges, and how it is cooled. The Energy Department posts each statement in a public database, and a missing or false filing can bring a civil penalty of up to $1,000,000 a day (Sec. 2(d)). That is a public accounting of data center water use, so a yea is scored Supports. Weight 80, the same as the other mandatory yearly water reports (H.R. 9825, S. 5054).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10950ih/html/BILLS-119hr10950ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 60, false, 'yea_supports', 'Introduced text, Sec. 2(b)(2)-(4) and Sec. 3: the same public statement must say what grid upgrades cost and who pays, how the data center is projected to change rates and average monthly bills for each class of customer for 10 years, and what power plants serve it. Reporting only: Sec. 2(f)(1) gives no power to approve, deny or change a data center. A yea is scored Supports. Weight 60: a little above the 50 given to other yearly reports (H.R. 9825, S. 5054) because the statement must cover cost sharing and bill effects, not only energy use. Close call.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10950ih/html/BILLS-119hr10950ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', 40, false, 'yea_supports', 'Introduced text, Sec. 2(b)(8): the public statement must say whether the sponsor has signed a nondisclosure agreement about the facility with any federal, state, tribal or local official, employee or agent, and Sec. 2(c)(2) says a redacted statement counts as incomplete. That requires more disclosure, so a yea is scored Supports. Weight 40, the same as S. 5054: one item in a bill whose main subject is resource use and cost.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10950ih/html/BILLS-119hr10950ih.htm');
  END IF;
END $$;

-- H.R. 9777 · 119th · datacenter_power, datacenter_water
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9777'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9777', 'Protecting Ratepayers Act',
      'Protecting Ratepayers Act', 'Would bar data centers of 5 megawatts or more from running unless all their power and water come from sources off the grid and the public water system.', DATE '2026-07-20', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/9777', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9777', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9777.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9777ih/html/BILLS-119hr9777ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 100, true, 'yea_supports', 'Introduced text, Sec. 3(1) and Sec. 4: 180 days after enactment a private owner may not build, own or run a new or existing data center of 5 megawatts or more (Sec. 2(2)) unless all its energy, including backup, comes from sources separate from the electric grid. Sec. 4 also gives the March 9, 2026 Ratepayer Protection Pledge proclamation the force of law. Keeping data center power costs off the grid and other customers fits this key''s protective position, so a yea is scored Supports. Weight 100, the same as the other off-grid bills (H.R. 6983, S. 3852).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9777ih/html/BILLS-119hr9777ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 80, false, 'yea_supports', 'Introduced text, Sec. 3(2): the same rule says all water, including backup water, must come from an on-site source or other sources separate from the public water system. That keeps data centers off public water supplies, so a yea is scored Supports. Close call: it limits use of the public system but sets no cap on what a data center may pump from its own source, so the weight is 80, below H.R. 10139 at 90. No datacenter_growth row, matching S. 3852 and H.R. 6983.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9777ih/html/BILLS-119hr9777ih.htm');
  END IF;
END $$;

-- H.R. 6984 · 119th · datacenter_water, datacenter_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 6984'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 6984', 'Data Center Transparency Act',
      'Data Center Transparency Act', 'Would have EPA report every 3 months on data center water use and the Energy Information Administration report twice a year on data center power use.', DATE '2026-01-08', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/6984', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/6984', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr6984.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6984ih/html/BILLS-119hr6984ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 70, true, 'yea_supports', 'Introduced text, Sec. 2(a): every 3 months EPA must report to Congress and post online the total water data centers use, how they reuse it, and how they affect local water systems, including drinking water supply, service interruptions, residential water rates and pollutants discharged. A public accounting of data center water use, so a yea is scored Supports. Weight 70, the same as S. 5640, whose text is similar. Close call: the duty falls on EPA, and the text sets no duty on data centers to hand over figures.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6984ih/html/BILLS-119hr6984ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 40, false, 'yea_supports', 'Introduced text, Sec. 2(b): the Energy Information Administration must collect each data center''s energy use every 6 months and report, by State, the total, the change, the number of new data centers and how household energy bills changed. Reporting only, so a yea is scored Supports at weight 40, the same as S. 5640.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6984ih/html/BILLS-119hr6984ih.htm');
  END IF;
END $$;

-- H.R. 7066 · 119th · datacenter_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 7066'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 7066', 'Stopping Hikes In Electricity from Large Load Demands Act',
      'SHIELD Act', 'Would have states consider making facilities over 75 megawatts pay the full cost of grid upgrades built to serve them.', DATE '2026-01-14', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/7066', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/7066', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr7066.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7066ih/html/BILLS-119hr7066ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 70, true, 'yea_supports', 'Introduced text, Sec. 2(a) (new PURPA Sec. 111(d)(22)-(23)) and Sec. 2(c): facilities with a peak demand over 75 megawatts are a customer class, and the utility must recover from that class all costs of generation, transmission and distribution upgrades built to serve it, including if a facility closes or uses less than planned; utilities must also give priority to requests that cut peak demand and use zero-emission power. Keeping costs off other customers is this key''s protective position, so a yea is scored Supports. Close call: like H.R. 9340, states must consider and decide on the standard within 2 years, not adopt it, so the weight is 70. The text says large load facility, not data center, so it is scored as a data center power bill under Colt''s Dec 11, 2026 large-load call.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7066ih/html/BILLS-119hr7066ih.htm');
  END IF;
END $$;

-- H.R. 9419 · 119th · datacenter_power, datacenter_water
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9419'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9419', 'Power and Water for Families Act of 2026',
      'Power and Water for Families Act of 2026', 'Would have states consider making customers of 100 megawatts or more pay the full cost of grid upgrades, and add tax credits for shared new power and water reuse.', DATE '2026-06-24', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/9419', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9419', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9419.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9419ih/html/BILLS-119hr9419ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 70, true, 'yea_supports', 'Introduced text, Secs. 101-103 and 105: a rate for a large-load customer (100 megawatts or more at one site) must recover the full incremental cost of generation, transmission and distribution upgrades, including if it ends its contract, and the utility must get financial assurances first. Utilities must also consider making large customers bring new generation (Sec. 102), and Sec. 105 adds a 30 percent tax credit for new generation that shares spare capacity with other customers without shifting costs to them. States must consider and decide on the standard within 2 years (Sec. 103). Keeping costs off other customers is this key''s protective position, so a yea is scored Supports. Close call: a consider standard, as in H.R. 9340, so the weight is 70. The text says large-load customer, not data center, so it is scored under Colt''s Dec 11, 2026 large-load call.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9419ih/html/BILLS-119hr9419ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 40, false, 'yea_supports', 'Introduced text, Sec. 201 (new Internal Revenue Code Sec. 48F(a), (c)(1)): a 30 percent credit for a project that installs an onsite water recycling system in an industrial, manufacturing, data center or food processing facility, or replaces freshwater such as groundwater with recycled water. Cutting the freshwater data centers draw fits this key''s protective position, so a yea is scored Supports. Close call: a voluntary tax credit that also covers other industries, as in S. 4506, so the weight is 40.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9419ih/html/BILLS-119hr9419ih.htm');
  END IF;
END $$;

-- H.R. 10570 · 119th · gov_transparency
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10570'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10570', 'No Secrets for Data Centers Act of 2026',
      'No Secrets for Data Centers Act of 2026', 'Would void secrecy clauses in data center deals that involve public officials, public money or public land, and bar incentives tied to secrecy.', DATE '2026-09-24', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10570', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10570', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10570.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10570ih/html/BILLS-119hr10570ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', 70, true, 'yea_supports', 'Introduced text, Sec. 2(a)-(c): for building a data center of more than 50 megawatts (Sec. 2(c)(4)), a nondisclosure clause signed before any lawsuit is void and cannot be enforced in court or arbitration if a public official is a party in that role, or if it touches public funds, public land or a public incentive. A data center operator may not get a public incentive that depends on agreeing to secrecy. That requires more disclosure, so a yea is scored Supports. Weight 70, the same as Utah S.B. 318, which bars governments from signing such agreements.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10570ih/html/BILLS-119hr10570ih.htm');
  END IF;
END $$;

-- H.R. 10465 · 119th · datacenter_water, datacenter_growth
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10465'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10465', 'Public Lands Accountability Act',
      'Public Lands Accountability Act', 'Would require full environmental reviews, public comment and water analysis before hyperscale data centers are allowed on public land.', DATE '2026-09-16', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10465', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10465', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10465.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10465ih/html/BILLS-119hr10465ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 40, true, 'yea_supports', 'Introduced text, Sec. 2(a), (c): a Bureau of Land Management permit or lease for a hyperscale data center (50 megawatts or more, Sec. 2(e)(1)) is a major federal action, and the environmental impact statement must analyze the water the site will use over 10 years, including for cooling and on-site power, and the effect on regional water supply, drought resilience and the water source. A water guardrail, so a yea is scored Supports. Weight 40: it is an analysis duty and covers public land only.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10465ih/html/BILLS-119hr10465ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_growth', 40, false, 'yea_opposes', 'Introduced text, Sec. 2(a), (b), (d): every BLM authorization for a hyperscale data center needs a full environmental impact statement, a public comment period of at least 45 days and a public hearing, and no categorical exclusion may be used. Sec. 3 adds a workforce plan for right-of-way applicants. These steps add hurdles to building on public land, so a yea is scored Opposes. Close call: it allows the projects and adds review, it does not ban them, so the weight is 40, below the 60 and 70 given to federal land bans (H.R. 11002, H.R. 9939).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10465ih/html/BILLS-119hr10465ih.htm');
  END IF;
END $$;

-- H.R. 10169 · 119th · datacenter_growth
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10169'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10169', 'To prohibit the provision of Federal financial benefit for the construction, expansion, or substantial rehabilitation of data centers on prime farmland and other certain farmland.',
      'To prohibit the provision of Federal financial benefit for the construction, expansion, or substantial rehabilitation of data centers on prime farmland and other certain farmland.', 'Would bar federal grants, tax credits and other federal money for building or expanding data centers on prime farmland.', DATE '2026-08-27', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10169', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10169', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10169.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10169ih/html/BILLS-119hr10169ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_growth', 40, true, 'yea_opposes', 'Introduced text, Sec. 1(a)-(b): no federal agency may give federal financial assistance, a tax credit, a tax deduction, accelerated depreciation or other federal financial benefit for building, expanding or substantially rebuilding a data center on prime farmland or other farmland described in the Farmland Protection Policy Act, for work that starts after enactment. Taking away federal incentives cuts against welcoming the investment, so a yea is scored Opposes. Weight 40: it reaches only farmland sites and only federal money, below S. 5689 at 90 and H.R. 10448 at 70.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10169ih/html/BILLS-119hr10169ih.htm');
  END IF;
END $$;

-- H.R. 10005 · 119th · datacenter_water, datacenter_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10005'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10005', 'Data Center Resource Disclosure Act',
      'Data Center Resource Disclosure Act', 'Would have the Commerce Department run a yearly voluntary survey of data center energy and water use and publish the results.', DATE '2026-07-30', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10005', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10005', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10005.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10005ih/html/BILLS-119hr10005ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 30, true, 'yea_supports', 'Introduced text, Sec. 2(a)-(b): every year the Assistant Secretary of Commerce for Communications and Information must ask each data center operator, on a voluntary basis, for its water use for the past year, take public comment, publish the results on an interactive map that names data centers that gave incomplete answers, and send Congress a report with recommendations. A voluntary survey, so a yea is scored Supports at a low weight, like other study and survey bills.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10005ih/html/BILLS-119hr10005ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 30, false, 'yea_supports', 'Introduced text, Sec. 2(a)(1)(A) and (b): the same yearly voluntary survey asks each data center operator for its energy use for the past year, and the results are published on a map. Voluntary and reporting only, so a yea is scored Supports at a low weight.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10005ih/html/BILLS-119hr10005ih.htm');
  END IF;
END $$;

-- H.R. 9629 · 119th · datacenter_water
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9629'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9629', 'Protecting Communities from Data Center Impacts Act of 2026',
      'Protecting Communities from Data Center Impacts Act of 2026', 'Would have the National Academies study how data centers affect the environment and public health, including water use and supply.', DATE '2026-07-09', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/9629', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9629', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9629.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9629ih/html/BILLS-119hr9629ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 30, true, 'yea_supports', 'Introduced text, Sec. 2(1)-(3): EPA must seek an agreement with the National Academies to assess data center effects on the environment and public health, including water consumption and water supply (and noise, air pollution, carbon emissions and waste), write recommendations to reduce them, and report to Congress in 180 days. Study only, so a yea is scored Supports at a low weight.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9629ih/html/BILLS-119hr9629ih.htm');
  END IF;
END $$;

-- H.R. 11064 · 119th · datacenter_water, datacenter_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 11064'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 11064', 'Data Center Community Empowerment Act of 2026',
      'Data Center Community Empowerment Act of 2026', 'Would have the Energy Department give local governments data, a toolkit and optional project reviews on data center energy, water and cost impacts.', DATE '2026-11-18', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/11064', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/11064', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr11064.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11064ih/html/BILLS-119hr11064ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 30, true, 'yea_supports', 'Introduced text, Sec. 2(b)(2)(D)-(F), (c) and (d): within 180 days the Energy Department sets up a program that gives state, local and tribal governments, on request, information on a proposed data center''s water withdrawals, water sources and cooling choices, a plain-English toolkit, and an optional independent review of a developer''s voluntary figures. Guidance only: Sec. 2(e) bars recommendations on whether to approve a project and Sec. 2(f) gives no power over siting. A yea is scored Supports at a low weight.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11064ih/html/BILLS-119hr11064ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 30, false, 'yea_supports', 'Introduced text, Sec. 2(b)(2)(A)-(C), (G), (c) and (d): the same program gives local governments information on projected electricity demand, needed grid upgrades, who is expected to pay for them and the effect on other ratepayers, and on backup and onsite generation. Guidance only, so a yea is scored Supports at a low weight.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11064ih/html/BILLS-119hr11064ih.htm');
  END IF;
END $$;

-- S. 5645 · 119th · datacenter_water, datacenter_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5645'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5645', 'Data Center Community Empowerment Act of 2026',
      'Data Center Community Empowerment Act of 2026', 'Would have the Energy Department give local governments data, a toolkit and optional project reviews on data center energy, water and cost impacts.', DATE '2026-09-30', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5645', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5645', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5645.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5645is/html/BILLS-119s5645is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 30, true, 'yea_supports', 'Introduced text (Senate companion of H.R. 11064), Sec. 2(b)(2)(D)-(F), (c) and (d): within 180 days the Energy Department sets up a program that gives state, local and tribal governments, on request, information on a proposed data center''s water withdrawals, water sources and cooling choices, a plain-English toolkit, and an optional independent review of a developer''s voluntary figures. Guidance only: Sec. 2(e) bars recommendations on whether to approve a project. A yea is scored Supports at a low weight.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5645is/html/BILLS-119s5645is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 30, false, 'yea_supports', 'Introduced text, Sec. 2(b)(2)(A)-(C), (G), (c) and (d): the same program gives local governments information on projected electricity demand, needed grid upgrades, who is expected to pay for them and the effect on other ratepayers, and on backup and onsite generation. Guidance only, so a yea is scored Supports at a low weight.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5645is/html/BILLS-119s5645is.htm');
  END IF;
END $$;

-- H.R. 10119 · 119th · datacenter_growth
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10119'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10119', 'Protecting Local Control of Data Centers Act',
      'Protecting Local Control of Data Centers Act', 'Would bar federal agencies from overriding state or local zoning, siting and permit rules for data centers on non-federal land.', DATE '2026-08-20', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10119', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10119', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10119.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10119ih/html/BILLS-119hr10119ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_growth', 30, true, 'yea_opposes', 'Introduced text, Sec. 2: a federal agency may not override, bypass or displace state or local land-use, zoning, siting or permitting authority for data centers on non-federal land, or make federal funds depend on a state or local government giving up that authority. It protects the power of local governments to say no or set conditions, so a yea is scored Opposes. Close call: it adds no new hurdle, it only blocks a federal shortcut, so the weight is 30, below H.R. 9262 at 50.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10119ih/html/BILLS-119hr10119ih.htm');
  END IF;
END $$;

-- H.R. 10976 · 119th · datacenter_growth
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10976'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10976', 'Community Control of Data Centers Act',
      'Community Control of Data Centers Act', 'Would bar federal funds for building or running a data center unless it follows state and local laws and gets required local approvals.', DATE '2026-11-10', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10976', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10976', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10976.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10976ih/html/BILLS-119hr10976ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_growth', 30, true, 'yea_opposes', 'Introduced text, Sec. 2: no federal funds may be used to build or run a data center unless it follows all state and local laws, including getting any required state or local approval, as the Energy Secretary decides with the Treasury Secretary. That ties federal money to local approval, so a yea is scored Opposes. Close call: it adds no new rule beyond following existing law, and it reaches only federally funded projects, so the weight is 30.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10976ih/html/BILLS-119hr10976ih.htm');
  END IF;
END $$;

