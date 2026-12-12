-- ────────────────────────────────────────────────────────────────────────────
-- GMO key (Dec 2026): one new key, gmo_rules, and three vote rows (data only)
-- ────────────────────────────────────────────────────────────────────────────
-- MERGE ORDER. This is migration 20270101001022. Main's highest is 001019 (batch 7). Key batch 11 uses
-- 001020 and the DOGE rebuild (#1603) uses 001021, so this one merges AFTER both. A migration that sorts
-- before one already applied makes the Netlify preview fail; if the preview fails on order while 001020
-- and 001021 are not on main yet, that is the reason, and this file is not renumbered.
--
-- WHAT IT ADDS. The key goes into dd_issue_keys (the same ON CONFLICT DO NOTHING insert as
-- 20261231000100), and 3 vr_measure_issues rows, all on measures already on file (as in 20270101000900):
--   gmo_rules Supports: H.R. 5371 (119th) Sec. 761 and H.R. 4366 (118th) Sec. 781, weight 20 each.
--   gmo_rules Opposes:  H.R. 7567 (119th) Sec. 10201(b), weight 20.
-- A measure that already has a roll call now also reads on the new key. No existing row, primary flag,
-- position or weight changes. No scoring, threshold or ground-truth logic changes. No roll call or
-- position rows are written.
--
-- THE SOURCE. Direction is read off the official text on GovInfo (read 2026-12-11); source_url is that
-- text. Supports means stronger labeling or safety review of GMO foods, or states keeping their say;
-- Opposes means looser review. Same direction as pesticide_rules and food_drug_safety.
--
-- CLOSE CALLS FOR COLT'S OK.
--   1. H.R. 7567 Sec. 10201(b) is a narrow exemption (plant-incorporated protectants from the plant's own
--      gene pool; EPA can still pull one back in; part of it matches an existing EPA exemption). Scored
--      Opposes because a yea means less federal review. If Colt reads it as mixed, it would become a
--      tag-only entry in db/bill-topic-tags.json.
--   2. H.R. 7567 Sec. 10006 (pilot for moving genetically engineered microorganisms between labs) and
--      Sec. 10213 (Office of Biotechnology Policy) are left unscored: lab organisms are not crops or
--      food, and the office only coordinates. This is a scope call, not a way to protect any record.
--   3. Weight 20 for a single provision inside a large bill, as batch 4 did.
--   4. Grade impact (information only): members who voted on H.R. 5371 (House rolls 281 and 285),
--      H.R. 4366 and H.R. 7567 (224-200) now also read on gmo_rules. The size of each change was not
--      computed (no database access from the box).
--
-- Idempotent: a missing on-file measure raises a NOTICE and is skipped; an existing (measure_id, issue_key)
-- pair is not inserted twice.
-- pack-generation: derived — every inserted row moves mappingVersion() in netlify/lib/vr-pack.ts.

INSERT INTO "dd_issue_keys" ("issue_key") VALUES ('gmo_rules')
ON CONFLICT ("issue_key") DO NOTHING;


-- H.R. 5371 · 119th · gmo_rules
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 5371'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'gmo_rules: vr_measures H.R. 5371 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gmo_rules') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'gmo_rules', 20, false, 'yea_supports',
       'Enrolled text, Div. B, Title VII, Sec. 761: the acceptable market name of any engineered animal approved before February 19, 2019 (the genetically engineered salmon) must include the words genetically engineered before the existing market name. A yea enacts that labeling rule, so it is scored Supports. Weight 20: one provision inside a large appropriations bill.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr5371enr/html/BILLS-119hr5371enr.htm');
  END IF;
END $$;

-- H.R. 4366 · 118th · gmo_rules
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 118 AND number = 'H.R. 4366'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'gmo_rules: vr_measures H.R. 4366 (118th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gmo_rules') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'gmo_rules', 20, false, 'yea_supports',
       'Enrolled text, Div. B, Title VII, Sec. 781: the acceptable market name of any engineered animal approved before February 19, 2019 (the genetically engineered salmon) must include the words genetically engineered before the existing market name. A yea enacts that labeling rule, so it is scored Supports. Weight 20: one provision inside a large appropriations bill.',
       'https://www.govinfo.gov/content/pkg/BILLS-118hr4366enr/html/BILLS-118hr4366enr.htm');
  END IF;
END $$;

-- H.R. 7567 · 119th · gmo_rules
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 7567'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'gmo_rules: vr_measures H.R. 7567 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gmo_rules') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'gmo_rules', 20, false, 'yea_opposes',
       'Passed text, Sec. 10201(b) amends FIFRA section 25(b) so plant-incorporated protectants (pest-killing traits made inside a plant) that come from the plant''s own gene pool, which includes gene-edited plants, are exempt from EPA pesticide registration, and their residues from the tolerance requirement, once EPA issues guidance. EPA can still pull a specific one back in. A yea enacts less federal review of those traits, so it is scored Opposes. Weight 20, like this bill''s other section-level rows.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm');
  END IF;
END $$;
