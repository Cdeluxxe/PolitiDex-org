-- ────────────────────────────────────────────────────────────────────────────
-- Big-bill deep mapping, batch 7 (Dec 2026): H.R. 3898 (119th), H.R. 1808 (117th), S. 1383 (119th), H.R. 4 (117th), S. 5653 (119th, BAAJA)
-- ────────────────────────────────────────────────────────────────────────────
-- MERGE ORDER. This is migration 20270101001019. It sorts after 001018 (batch 6, merged) and after the numbers
-- held by open PRs: 001016 (#1593, key batch 11) and 001017 (#1587, DOGE). A migration that sorts
-- before an applied one fails the deploy, so if any of those land after this one they must be renumbered.
--
-- WHAT IT ADDS (official texts on GovInfo, the text each recorded vote was on: H.R. 3898, H.R. 1808 and
-- H.R. 4 as engrossed in the House; S. 1383 as the engrossed House amendment):
--   1. vr_measure_provisions rows (preview only; per-provision scoring is not live) naming the section
--      each topic rests on.
--   2. vr_measure_issues rows (is_primary = false, weight 20).
--   Rule (owner, Dec 9, 2026): a clear supports or opposes side plus a cited section is scored. Tag-only
--   (db/bill-topic-tags.json) is only for incidental mentions with no side or a section that cuts both ways.
--   No new issue keys. No rows on no-pole or *_balance keys.
--
--   S. 5653 (BAAJA) is included: nuclear_power yea_supports, added to its ground-truth ledger
--   db/bill-standard/119-s-5653.json (owner's OK, Dec 11, 2026) so the bill page shows it, and added
--   here as the roll-forward Voting Record row so it counts in scoring. Its votes, including House
--   roll 332 (motion to concur in the Senate amendment, typed passage), sit on the S. 5653 measure.
--
-- CLOSE CALLS, APPROVED. The five sides after the CLOSE CALLS banner below were proposed as close calls
--   and approved by the owner on Dec 11, 2026. They stay in this migration.
--
-- Idempotent: a missing measure raises a NOTICE and is skipped; an existing
-- (measure_id, issue_key, support_meaning) is not inserted twice; each provision is guarded by NOT EXISTS on its label.
-- pack-generation: derived — every inserted vr_measure_issues row moves mappingVersion() in
--   netlify/lib/vr-pack.ts.

-- H.R. 3898 · 119th · H.R. 3898 (PERMIT Act; GovInfo BILLS-119hr3898eh)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 3898' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 7: vr_measures H.R. 3898 (119th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'No permits for farm stormwater and pesticide discharges') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'No permits for farm stormwater and pesticide discharges', 'Secs. 10, 11: Sec. 10 bars EPA from requiring a Clean Water Act permit, or directly or indirectly requiring a state to require one, for stormwater discharges from agricultural land that occur in direct response to precipitation, and Sec. 11 says no permit is required for a discharge into navigable waters of a pesticide authorized under the Federal Insecticide, Fungicide, and Rodenticide Act that results from its application, with listed exceptions.', 'gov_regulation', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3898eh/html/BILLS-119hr3898eh.htm', 300);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_regulation' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_regulation', 20, false, 'yea_supports', 'Secs. 10, 11. Sec. 10 bars EPA from requiring a Clean Water Act permit, or directly or indirectly requiring a state to require one, for stormwater discharges from agricultural land that occur in direct response to precipitation, and Sec. 11 says no permit is required for a discharge into navigable waters of a pesticide authorized under the Federal Insecticide, Fungicide, and Rodenticide Act that results from its application, with listed exceptions. This is the text the House passed (engrossed). Batch 7 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3898eh/html/BILLS-119hr3898eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Rain-only streams and some farmland left out of federal waters') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Rain-only streams and some farmland left out of federal waters', 'Sec. 20: Sec. 20 amends the Clean Water Act definition of navigable waters to exclude ephemeral features that flow only in direct response to precipitation, components of waste treatment systems, and certain prior converted cropland. A yea narrows the waters the Act protects, the opposite of this topic''s protect-rivers-and-lakes side.', 'water', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3898eh/html/BILLS-119hr3898eh.htm', 310);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 20, false, 'yea_opposes', 'Sec. 20. Sec. 20 amends the Clean Water Act definition of navigable waters to exclude ephemeral features that flow only in direct response to precipitation, components of waste treatment systems, and certain prior converted cropland. A yea narrows the waters the Act protects, the opposite of this topic''s protect-rivers-and-lakes side. This is the text the House passed (engrossed). Batch 7 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3898eh/html/BILLS-119hr3898eh.htm');
  END IF;
END $$;

-- S. 1383 · 119th · S. 1383 (SAVE America Act (House amendment); GovInfo BILLS-119s1383eah)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'senate' AND congress = 119 AND number = 'S. 1383' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 7: vr_measures S. 1383 (119th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Photo ID to get a ballot in person') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Photo ID to get a ballot in person', 'Sec. 3 (new HAVA Sec. 303A(a)(1)): Sec. 3 adds a section 303A to the Help America Vote Act under which an election official may not provide a federal-election ballot to a voter who wants to vote in person unless the voter presents a valid physical photo identification; a voter without it may cast a provisional ballot that counts only if the voter presents the ID, or an affidavit of a religious objection to being photographed, within 3 days.', 'voter_id', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119s1383eah/html/BILLS-119s1383eah.htm', 300);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'voter_id' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'voter_id', 20, false, 'yea_supports', 'Sec. 3 (new HAVA Sec. 303A(a)(1)). Sec. 3 adds a section 303A to the Help America Vote Act under which an election official may not provide a federal-election ballot to a voter who wants to vote in person unless the voter presents a valid physical photo identification; a voter without it may cast a provisional ballot that counts only if the voter presents the ID, or an affidavit of a religious objection to being photographed, within 3 days. This is the House amendment the House passed (engrossed amendment). Batch 7 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1383eah/html/BILLS-119s1383eah.htm');
  END IF;
END $$;

-- H.R. 4 · 117th · H.R. 4 (John R. Lewis Voting Rights Advancement Act of 2021; GovInfo BILLS-117hr4eh)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 117 AND number = 'H.R. 4' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 7: vr_measures H.R. 4 (117th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Stricter voter ID rules need preclearance') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Stricter voter ID rules need preclearance', 'Sec. 6 (new VRA Sec. 4A): Sec. 6 adds a practice-based preclearance section 4A to the Voting Rights Act: a state or political subdivision may not put a newly adopted covered practice into effect until it complies with the preclearance requirement, and the covered practices include any change making documentation or proof-of-identity requirements to vote or register more stringent than state law the day before enactment, and a voter ID requirement that does not let a voter sign a sworn written statement of identity instead. A yea limits new voter ID rules, the opposite of this topic''s side.', 'voter_id', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-117hr4eh/html/BILLS-117hr4eh.htm', 300);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'voter_id' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'voter_id', 20, false, 'yea_opposes', 'Sec. 6 (new VRA Sec. 4A). Sec. 6 adds a practice-based preclearance section 4A to the Voting Rights Act: a state or political subdivision may not put a newly adopted covered practice into effect until it complies with the preclearance requirement, and the covered practices include any change making documentation or proof-of-identity requirements to vote or register more stringent than state law the day before enactment, and a voter ID requirement that does not let a voter sign a sworn written statement of identity instead. A yea limits new voter ID rules, the opposite of this topic''s side. This is the text the House passed (engrossed). Batch 7 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr4eh/html/BILLS-117hr4eh.htm');
  END IF;
END $$;

-- ════════════════════════════════════════════════════════════════════════════
-- CLOSE CALLS, APPROVED BY THE OWNER ON DEC 11, 2026. These five sides stay.
-- ════════════════════════════════════════════════════════════════════════════

-- CLOSE CALL (APPROVED DEC 11, 2026) · H.R. 3898 · 119th · H.R. 3898 (PERMIT Act; GovInfo BILLS-119hr3898eh)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 3898' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 7: vr_measures H.R. 3898 (119th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Farm stormwater needs no permit') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Farm stormwater needs no permit', 'Sec. 10: Sec. 10 bars EPA from requiring a Clean Water Act permit, or directly or indirectly requiring a state to require one, for stormwater discharges, including from subsurface drainage, from agricultural land that occur in direct response to precipitation.', 'rural_ag', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3898eh/html/BILLS-119hr3898eh.htm', 400);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'rural_ag' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'rural_ag', 20, false, 'yea_supports', 'Sec. 10. Sec. 10 bars EPA from requiring a Clean Water Act permit, or directly or indirectly requiring a state to require one, for stormwater discharges, including from subsurface drainage, from agricultural land that occur in direct response to precipitation. This is the text the House passed (engrossed). Batch 7 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3898eh/html/BILLS-119hr3898eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Water recharge sites on Army Corps lands') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Water recharge sites on Army Corps lands', 'Sec. 24: Sec. 24 directs the Secretary of the Army, through the Chief of Engineers, to identify within 1 year Corps lands well suited for water recharge, including aquifer recharge and managed aquifer recharge projects, and to set clear and simple permitting processes for water recharge projects on them.', 'water_storage', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3898eh/html/BILLS-119hr3898eh.htm', 410);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water_storage' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water_storage', 20, false, 'yea_supports', 'Sec. 24. Sec. 24 directs the Secretary of the Army, through the Chief of Engineers, to identify within 1 year Corps lands well suited for water recharge, including aquifer recharge and managed aquifer recharge projects, and to set clear and simple permitting processes for water recharge projects on them. This is the text the House passed (engrossed). Batch 7 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3898eh/html/BILLS-119hr3898eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'No Clean Water Act permit for approved pesticide uses') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'No Clean Water Act permit for approved pesticide uses', 'Sec. 11: Sec. 11 says no permit is required by EPA or a state under the Clean Water Act for a discharge into navigable waters of a pesticide authorized under the Federal Insecticide, Fungicide, and Rodenticide Act, or its residue, resulting from its application, with listed exceptions. A yea removes a review layer, the opposite of this topic''s side.', 'pesticide_rules', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3898eh/html/BILLS-119hr3898eh.htm', 420);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pesticide_rules' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'pesticide_rules', 20, false, 'yea_opposes', 'Sec. 11. Sec. 11 says no permit is required by EPA or a state under the Clean Water Act for a discharge into navigable waters of a pesticide authorized under the Federal Insecticide, Fungicide, and Rodenticide Act, or its residue, resulting from its application, with listed exceptions. A yea removes a review layer, the opposite of this topic''s side. This is the text the House passed (engrossed). Batch 7 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3898eh/html/BILLS-119hr3898eh.htm');
  END IF;
END $$;

-- CLOSE CALL (APPROVED DEC 11, 2026) · H.R. 1808 · 117th · H.R. 1808 (Assault Weapons Ban of 2022; GovInfo BILLS-117hr1808eh)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 117 AND number = 'H.R. 1808' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 7: vr_measures H.R. 1808 (117th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Byrne grants may pay for buy-backs') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Byrne grants may pay for buy-backs', 'Sec. 6: Sec. 6 adds compensation for surrendered semiautomatic assault weapons and large capacity ammunition feeding devices under buy-back programs to the allowed uses of Byrne Justice Assistance Grants.', 'tough_on_crime', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1808eh/html/BILLS-117hr1808eh.htm', 400);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tough_on_crime' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'tough_on_crime', 20, false, 'yea_supports', 'Sec. 6. Sec. 6 adds compensation for surrendered semiautomatic assault weapons and large capacity ammunition feeding devices under buy-back programs to the allowed uses of Byrne Justice Assistance Grants. This is the text the House passed (engrossed). Batch 7 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1808eh/html/BILLS-117hr1808eh.htm');
  END IF;
END $$;

-- CLOSE CALL (APPROVED DEC 11, 2026) · S. 1383 · 119th · S. 1383 (SAVE America Act (House amendment); GovInfo BILLS-119s1383eah)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'senate' AND congress = 119 AND number = 'S. 1383' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 7: vr_measures S. 1383 (119th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Photo ID copy with mail ballots') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Photo ID copy with mail ballots', 'Sec. 3 (new HAVA Sec. 303A(a)(2)): Sec. 3 bars an election official from accepting a federal-election ballot from a voter who votes other than in person unless it comes with a copy of a valid photo identification, or the last four digits of the voter''s Social Security number and an affidavit that the voter could not obtain a copy; ballots from absent uniformed services voters and certain others are excepted. A yea adds a requirement to voting by mail, the opposite of this topic''s protect-and-expand side.', 'mail_voting', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-119s1383eah/html/BILLS-119s1383eah.htm', 400);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'mail_voting' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'mail_voting', 20, false, 'yea_opposes', 'Sec. 3 (new HAVA Sec. 303A(a)(2)). Sec. 3 bars an election official from accepting a federal-election ballot from a voter who votes other than in person unless it comes with a copy of a valid photo identification, or the last four digits of the voter''s Social Security number and an affidavit that the voter could not obtain a copy; ballots from absent uniformed services voters and certain others are excepted. A yea adds a requirement to voting by mail, the opposite of this topic''s protect-and-expand side. This is the House amendment the House passed (engrossed amendment). Batch 7 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1383eah/html/BILLS-119s1383eah.htm');
  END IF;
END $$;

-- ════════════════════════════════════════════════════════════════════════════
-- BAAJA roll-forward of the ledger seed (enacted text H.R. 2347, GovInfo BILLS-119hr2347enr).
-- ════════════════════════════════════════════════════════════════════════════
-- S. 5653 · 119th · S. 5653 (BAAJA; GovInfo BILLS-119hr2347enr)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'senate' AND congress = 119 AND number = 'S. 5653' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 7: vr_measures S. 5653 (119th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Nuclear licensing eased') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Nuclear licensing eased', 'Div. A, Title V, Secs. 1501-1502: Sec. 1501 lets the NRC issue a reactor construction permit, operating license or combined license without a hearing when no one whose interest may be affected asks for one, and Sec. 1502 lets a uranium enrichment facility be built before its license is issued.', 'nuclear_power', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2347enr/html/BILLS-119hr2347enr.htm', 300);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'nuclear_power' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url, review_status)
    VALUES (m_id, 'nuclear_power', 100, false, 'yea_supports', 'Div. A, Title V, Secs. 1501-1502. Sec. 1501 lets the NRC issue a reactor construction permit, operating license or combined license without a hearing when no one whose interest may be affected asks for one, and Sec. 1502 lets a uranium enrichment facility be built before its license is issued. This is the enacted text (H.R. 2347, Public Law 119-155, which carries the BAAJA substitute). Added to the S. 5653 ledger on Dec 11, 2026 with the owner''s OK; roll-forward of 20261214000000_vr_seed_baaja_s5653.sql.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2347enr/html/BILLS-119hr2347enr.htm', 'curated');
  END IF;
END $$;
