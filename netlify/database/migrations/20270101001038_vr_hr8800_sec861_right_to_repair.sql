-- ────────────────────────────────────────────────────────────────────────────
-- H.R. 8800 (FY2027 NDAA), Sec. 861 → right_to_repair; clear the stored "primary" flag on its strong_defense row (data only)
-- ────────────────────────────────────────────────────────────────────────────
-- Approved by the owner Dec 15, 2026: the Goodlander and Harrigan military right-to-repair cards move to the
-- existing right_to_repair key, and Sec. 861 of H.R. 8800 is mapped to right_to_repair (counts 1).
--
-- WHAT IT DOES.
--   1. Adds one vr_measure_provisions row for Sec. 861 on right_to_repair, yea_supports, so the section counts 1 there.
--   2. Adds the vr_measure_issues row (H.R. 8800, right_to_repair, yea_supports). No weight or primary value is set;
--      those columns keep their defaults.
--   3. Sets is_primary = false on the H.R. 8800 strong_defense row. Nothing in scoring reads that flag.
--
-- NO WEIGHTS (owner rule). Each separate idea counts 1. The strong_defense mapping stays as it is.
-- Idempotent: each insert is guarded; the update only touches a row still flagged.
-- pack-generation: derived — an inserted vr_measure_issues row moves mappingVersion() in netlify/lib/vr-pack.ts.

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE congress = 119 AND chamber = 'house' AND number = 'H.R. 8800' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'H.R. 8800 (119th) is not on file; nothing to map';
    RETURN;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Military right to repair: default government purpose rights (Sec. 861)') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Military right to repair: default government purpose rights (Sec. 861)',
      'Div. A, Sec. 861, "Reform of technical data and software rights to support competition, sustainment, and readiness": technical data, computer software and documentation delivered under Defense Department contracts are provided with government purpose rights unless the contractor shows, by clear and convincing evidence, that it is entitled to more restrictive rights. It also lets detailed manufacturing or process data be released for maintenance and repair in wartime or contingency operations. A yea backs the military''s ability to fix and maintain its own equipment.',
      'right_to_repair', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm', 900);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'right_to_repair' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'right_to_repair', 'yea_supports',
      'Div. A, Sec. 861 makes government purpose rights the default for technical data and software delivered under Defense Department contracts, and allows release of manufacturing data for repair in wartime or contingency operations. A yea backs the military''s ability to fix and maintain its own equipment, so it is scored Supports on right to repair. The House passed H.R. 8800 on July 22, 2026, 216-212 (Roll Call 278).',
      'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm');
  END IF;

  UPDATE vr_measure_issues SET is_primary = false
   WHERE measure_id = m_id AND issue_key = 'strong_defense' AND is_primary = true;
END $$;
