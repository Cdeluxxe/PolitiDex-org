-- ───────────────────────────────────────────────────────────
-- H.R. 1 (119th) Senate passage line: show 51-50, the tally congress.gov records
-- ───────────────────────────────────────────────────────────
-- DISPLAY TEXT ONLY. One row in vr_measure_actions, the H.R. 1 Senate-passage timeline step seeded by
-- 20260721000000_create_vr_measure_actions_provisions.sql. No vote row, position, weight, roll call
-- total or mapping changes.
--
-- OFFICIAL RECORD. congress.gov actions: "Passed Senate with an amendment by Yea-Nay Vote. 51 - 50.
-- Record Vote Number: 372." The Senate Daily Press for July 1, 2025 says "By a vote of 51-50, with the
-- Vice President voting affirmatively to break the tie". The senate.gov roll call page lists the
-- senators only: "YEAs 50 NAYs 50 Vice President of the United States Voted Yea". The new text gives
-- the 51-50 result and says the senators split 50-50.
--
-- Guarded: updates only the H.R. 1 (119th) passed_senate row that still carries the old wording, so a
-- re-run, or a row already changed by hand, is left alone. A missing measure or row is skipped.

UPDATE vr_measure_actions a
   SET text = 'Senate passed an amended version, 51–50, with the Vice President breaking the 50–50 tie (roll call 372).'
  FROM vr_measures m
 WHERE a.measure_id = m.id
   AND m.number = 'H.R. 1'
   AND m.congress = 119
   AND a.stage = 'passed_senate'
   AND a.text = 'Senate passed an amended version, 50–50 on the Vice President''s tie-break (roll call 372).';
