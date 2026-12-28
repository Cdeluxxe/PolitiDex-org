-- -----------------------------------------------------------------------------
-- Wave 25 (Trump Term 2 batch 8) follow-up: leave the two routine administrative
-- orders unmapped (Dec 27, 2026).
--
-- Wave 25 (20270101001079) was already applied on the pull request's Deploy
-- Preview database, so that file stays exactly as applied. This forward
-- migration carries the correction instead.
--
-- Executive Order 14441 (Department of Justice order of succession) and
-- Executive Order 14444 (December 24, 2026 holiday closure) are routine
-- administrative orders. Executive action issue mappings carry no weight, so a
-- routine administrative order is left unmapped rather than filed at a lowered
-- weight. db/exec-action-seed.json already leaves both unmapped.
--
-- 20270101001080 removes the same two rows, but it sorts BEFORE wave 25, so a
-- database that applies wave 25 after 001080 (production, once this branch
-- merges) gets those rows inserted again by the applied wave 25 file. This
-- migration sorts after wave 25 and removes them again. Each delete is scoped
-- to the executive order row and is a no-op when the row is absent.
--
-- The weight column stays on vr_measure_issues for legislative bills. Nothing
-- on the executive lane reads it.
-- -----------------------------------------------------------------------------

DELETE FROM vr_measure_issues mi
 USING vr_measures m
 WHERE mi.measure_id = m.id
   AND m.measure_type = 'executive_order'
   AND m.chamber = 'executive'
   AND (
     (m.number = 'Executive Order 14441' AND mi.issue_key = 'civil_service_control')
     OR (m.number = 'Executive Order 14444' AND mi.issue_key = 'econ_workers')
   );
