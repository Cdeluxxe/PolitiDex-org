-- ────────────────────────────────────────────────────────────────────────────
-- Tagger audit batch 3 — fix-ups after the runbook check (data only)
-- ────────────────────────────────────────────────────────────────────────────
-- 20261230000000_vr_tagger_batch3_sides.sql added five rows on measures that
-- already carry recorded roll calls. Each was re-read against
-- db/vr-ingest-runbook.md (rules 20-23, 30, 41, 48, the per-measure refusal
-- records and the parent/child key links). Four fail and are removed here:
--   118 H.R. 815  usaid_foreign_aid  — rule 23
--   117 H.R. 1319 cut_spending       — rule 41
--   117 H.R. 3684 cut_spending       — rules 41 and 23
--   117 H.R. 4346 cut_spending       — rules 41 and 23
-- 118 H.R. 8035 usaid_foreign_aid passes every check and stays.
--
-- Rule 20: leaving a key out of db/vr-issue-seed.json is not a removal, so the
-- rows are deleted here AND dropped from the seed mirror. The earlier migration
-- is not edited (a database that already ran it keeps its history).
--
-- Guarded and idempotent (runbook rule 32): each DELETE matches the measure, the key, weight, primary flag, direction AND the
-- exact batch-3 rationale, so it can only remove the row batch 3 wrote, and a
-- re-run (or a database that never got the row) deletes nothing.
--
-- pack-generation: derived — every row removed moves mappingVersion() in
--   netlify/lib/vr-pack.ts, so member packs built on the old mapping retire.

-- H.R. 815 · 118th — remove usaid_foreign_aid: runbook rule 23 (two-flank nay bloc, read per key): the ingested roll is Senate 118/2/154 (79-18). Three of the 18 nays objected to the package's Israel provisions, not to foreign aid, and favored the humanitarian accounts the row cites; a yea_opposes row would record them as backing foreign-aid cuts. The two flanks disagree on this key, so it is refused. (H.R. 8035's row stays: its House roll 118/2/151 nay bloc is one flank.)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 118 AND number = 'H.R. 815'
   LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues
     WHERE measure_id = m_id AND issue_key = 'usaid_foreign_aid'
       AND weight = 45 AND is_primary = false AND support_meaning = 'yea_opposes'
       AND rationale = 'CRS summary (public law): funds International Disaster Assistance, Migration and Refugee Assistance and the Economic Support Fund; this key is cutting foreign aid.';
  END IF;
END $$;

-- H.R. 1319 · 117th — remove cut_spending: runbook rule 41 (cousin wall on the shipped scope note): cut_spending's OUT list in issue-scope.js sends 'the fiscal total and whether the deficit moved' to national_debt, and its IN list is rescissions and line-by-line reductions. The row's own reason ('already reads national_debt opposes') is the fiscal total, so it double-reads one vote on two cousin keys.
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 117 AND number = 'H.R. 1319'
   LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues
     WHERE measure_id = m_id AND issue_key = 'cut_spending'
       AND weight = 45 AND is_primary = false AND support_meaning = 'yea_opposes'
       AND rationale = 'CRS summary (public law): provides additional COVID-19 relief funding across the economy; already reads national_debt opposes.';
  END IF;
END $$;

-- H.R. 3684 · 117th — remove cut_spending: runbook rule 41 (as H.R. 1319) and rule 23: the House roll 117/1/369 nays include six members who voted no for reasons unrelated to cutting spending, so the nay bloc is two-flank on this key.
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 117 AND number = 'H.R. 3684'
   LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues
     WHERE measure_id = m_id AND issue_key = 'cut_spending'
       AND weight = 45 AND is_primary = false AND support_meaning = 'yea_opposes'
       AND rationale = 'CRS summary (public law): "provides new funding for infrastructure projects"; already reads national_debt opposes.';
  END IF;
END $$;

-- H.R. 4346 · 117th — remove cut_spending: runbook rule 41 (as H.R. 1319) and rule 23: the Senate roll 117/2/271 nays include a member who opposed the subsidies for reasons unrelated to cutting spending, so the nay bloc is two-flank on this key.
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 117 AND number = 'H.R. 4346'
   LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues
     WHERE measure_id = m_id AND issue_key = 'cut_spending'
       AND weight = 45 AND is_primary = false AND support_meaning = 'yea_opposes'
       AND rationale = 'CRS summary (public law): "provides funds to support the domestic production of semiconductors"; already reads national_debt opposes.';
  END IF;
END $$;
