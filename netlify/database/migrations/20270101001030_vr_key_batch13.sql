-- ────────────────────────────────────────────────────────────────────────────
-- Key batch 13 (Dec 2026): one new key and its bill rows (data only)
-- ────────────────────────────────────────────────────────────────────────────
-- MERGE ORDER. This is migration 20270101001030. A migration that sorts before one already applied makes
-- the Netlify preview fail, so renumber this one if it merges out of order.
--
-- WHAT IT ADDS. grid_reliability goes into dd_issue_keys (the same ON CONFLICT DO NOTHING insert as
-- 20270101001026), and 4 vr_measure_issues rows. Every measure is already on file with its House roll
-- call, so those roll calls now also read on the new key, as in 20270101001012. No existing row, primary
-- flag, position or weight changes; each bill keeps its primary row on energy_production. No scoring,
-- threshold or ground-truth logic changes. Every new row is not primary.
--
-- THE SOURCE. Direction is read off each bill's engrossed text on GovInfo; source_url is that text.
--
-- Idempotent: a missing on-file measure raises a NOTICE and is skipped; an existing (measure_id, issue_key)
-- pair is not inserted twice.
-- pack-generation: derived — every inserted row moves mappingVersion() in netlify/lib/vr-pack.ts.

INSERT INTO "dd_issue_keys" ("issue_key") VALUES ('grid_reliability')
ON CONFLICT ("issue_key") DO NOTHING;


-- H.R. 1047 · 119th · grid_reliability (Roll no. 279, Sep 18, 2025)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 1047'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'grid_reliability: vr_measures H.R. 1047 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'grid_reliability') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'grid_reliability', 100, false, 'yea_supports',
       'Engrossed text (GRID Power Act): Sec. 3 has FERC start a rulemaking within 90 days so new dispatchable power projects that improve grid reliability and resource adequacy can connect quickly, letting transmission providers propose moving those projects up the interconnection queue. A yea adds a step meant to keep steady power available, so it is scored Supports.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr1047eh/html/BILLS-119hr1047eh.htm');
  END IF;
END $$;

-- H.R. 3616 · 119th · grid_reliability (Roll no. 347, Dec 17, 2025)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 3616'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'grid_reliability: vr_measures H.R. 3616 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'grid_reliability') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'grid_reliability', 100, false, 'yea_supports',
       'Engrossed text (Reliable Power Act): Sec. 2 amends Sec. 215 of the Federal Power Act to add an annual long-term assessment of whether the bulk-power system can supply enough electricity, and a FERC review and comment step for pending federal agency rules that affect generation resources. A yea adds reliability checks, so it is scored Supports.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr3616eh/html/BILLS-119hr3616eh.htm');
  END IF;
END $$;

-- H.R. 3628 · 119th · grid_reliability (Roll no. 323, Dec 11, 2025)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 3628'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'grid_reliability: vr_measures H.R. 3628 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'grid_reliability') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'grid_reliability', 100, false, 'yea_supports',
       'Engrossed text (State Planning for Reliability and Affordability Act): Sec. 2 adds a PURPA Sec. 111(d) standard for states to consider: utilities that use integrated resource planning set measures to keep reliable generation running, or buy power from it, over a 10-year period. A yea adds a reliability planning standard, so it is scored Supports.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr3628eh/html/BILLS-119hr3628eh.htm');
  END IF;
END $$;

-- H.R. 3632 · 119th · grid_reliability (Roll no. 342, Dec 16, 2025)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 3632'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'grid_reliability: vr_measures H.R. 3632 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'grid_reliability') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'grid_reliability', 100, false, 'yea_supports',
       'Engrossed text (Power Plant Reliability Act of 2025): Sec. 2 rewrites Sec. 207 of the Federal Power Act so FERC can act on service likely to become inadequate within 5 years, and requires owners to notify FERC and affected states at least 5 years before retiring a generating unit, with the notices made public. A yea adds notice before plants close, so it is scored Supports.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr3632eh/html/BILLS-119hr3632eh.htm');
  END IF;
END $$;
