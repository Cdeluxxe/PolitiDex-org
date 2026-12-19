-- Mapping audit follow-up (Dec 2026): retract two bill-topic mappings the
-- recorded text does not support.
--
--   1. H.R. 3106 (119th, WINTER Act of 2025) -> infrastructure ("Rebuild Roads & Bridges").
--      Added by 20270101001045. The bill orders Homeland Security to run a
--      preparedness exercise for a terrorist attack during extreme cold. It
--      invests nothing in roads, bridges, water systems or the power grid, which
--      is what the Rebuild Roads & Bridges topic is about. Its
--      disaster_resilience row is correct and stays.
--
--   2. H.R. 4346 (117th, CHIPS and Science Act) -> econ_growth ("Pro-Growth Deregulation").
--      Added by 20260810000000. The act pays subsidies and credits to build
--      semiconductor factories. Subsidies are not deregulation or tax cuts, which
--      is what the Pro-Growth Deregulation topic is about. Its chips_manufacturing,
--      tech_innovation, china_policy, nuclear_power, strong_defense and
--      national_debt rows stay.
--
-- Each DELETE names the one measure and the one key. db/vr-issue-seed.json drops
-- the same two rows in the same change, so a later POST /seed-issues cannot
-- write them back (applyCuratedIssueSeed upserts every key the seed carries).
-- No ranking field is written or changed: each separate idea counts 1 on its topic.
--
-- pack-generation: derived — the fingerprint moves with these rows;
--   confirm with scripts/test-vr-pack-key-version.mjs after the wave lands.

DELETE FROM vr_measure_issues
 WHERE issue_key = 'infrastructure'
   AND measure_id IN (SELECT id FROM vr_measures
                       WHERE congress = 119 AND chamber = 'house' AND number = 'H.R. 3106');

DELETE FROM vr_measure_issues
 WHERE issue_key = 'econ_growth'
   AND measure_id IN (SELECT id FROM vr_measures
                       WHERE congress = 117 AND chamber = 'house' AND number = 'H.R. 4346');
