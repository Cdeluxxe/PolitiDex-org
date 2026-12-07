-- ────────────────────────────────────────────────────────────────────────────
-- S.J.Res. 83 (119th) on Military Strikes on Cartels (cartel_strikes) — Opposes
-- ────────────────────────────────────────────────────────────────────────────
-- WHAT IT ADDS. One vr_measure_issues row: S.J.Res. 83 on cartel_strikes, weight
-- 70, not primary, yea_opposes. Its three existing rows (restraint w100 PRIMARY,
-- war_powers w70, strong_defense w55) are not touched, and no measure, roll call
-- or position is created: Senate roll 119/1/555 (motion to discharge, rejected
-- 48-51, 2025-10-08) was ingested by Federal wave F7, and a vote publishes every
-- mapping row on its measure (db/vr-ingest-runbook.md rule 48).
--
-- THE READING (rule 22, read backwards). The resolution's findings name the
-- September 2 and September 15, 2025 strikes on vessels, and section 2(a)
-- directs the President to end the use of Armed Forces for hostilities against
-- designated terrorist organizations and any non-state organization engaged in
-- drug trafficking unless Congress declares war or specifically authorizes
-- force. cartel_strikes asks to use U.S. military force against drug cartels
-- (alignment-tool.js scope), so a yea ordered that force to stop and a nay left it
-- in place: yea_opposes. Not primary and weight 70, because the command is one of
-- three target classes in a general withdrawal order; restraint stays primary.
-- Rule 23: the 51 nays are a read of one question (do not discharge), not two
-- flanks that disagree about this key. Rule 28 does not apply (not checks_balances).
--
-- WHAT IT MOVES. Member rows only: 97 judged senators from roll 555 gain a read
-- on cartel_strikes (yeas Opposes, nays Supports). It is the first act on this
-- key, and the record engine needs two acts per member (_RD_THIN_MIN = 2), so no
-- member shows a lean on it yet. No scoring rule, weight, ground-truth check or
-- primary flag changes.
--
-- Independent of the batch-6 migration (20270101000200): they touch different
-- measures, so either can land first.
--
-- Idempotent: a missing measure raises a NOTICE and is skipped; an existing
-- (measure_id, issue_key) pair is left alone.
--
-- pack-generation: derived — the row below, guarded by NOT EXISTS so a re-run is
--   a no-op. When it lands it moves mappingVersion() in netlify/lib/vr-pack.ts,
--   so every member pack built on the old mapping is retired by its key.

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'resolution' AND chamber = 'senate' AND congress = 119 AND number = 'S.J.Res. 83'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'sjres83 cartel_strikes: vr_measures S.J.Res. 83 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cartel_strikes') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'cartel_strikes', 70, false, 'yea_opposes',
       'The resolution''s findings name the September 2 and September 15, 2025 strikes on vessels, and section 2(a) directs the President to end the use of Armed Forces for hostilities against designated terrorist organizations and non-state drug trafficking groups unless Congress declares war or authorizes force. A yea ordered those strikes to stop, so it is read against using military force on cartels; a nay left them in place. Weight 70 and not primary because it is one of three targets in a general withdrawal order.',
       'https://www.govinfo.gov/content/pkg/BILLS-119sjres83is/html/BILLS-119sjres83is.htm');
  END IF;
END $$;
