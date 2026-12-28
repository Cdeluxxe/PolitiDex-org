-- -----------------------------------------------------------------------------
-- Executive action issue mappings carry no weight (Dec 27, 2026).
--
-- An executive action either maps to a canonical issue with a direction
-- (advances / opposes) or it is left unmapped. Every mapped action counts
-- equally on its issue. Routine administrative orders that were filed on an
-- issue only at a lowered weight are removed from that issue.
--
-- Executive actions share vr_measure_issues with legislative bills, so the
-- weight column itself stays: bill rows, the bill ingest and the historical
-- seed migrations still write it. Nothing on the executive lane reads it any
-- more (db/exec-action-seed.json, exec-action-data.js, consistency.js and the
-- executive action page no longer carry it).
--
-- Removes:
--   Executive Order 14371 (holiday closure, Dec 24 and 26, 2025) -> econ_workers
--   Executive Order 14441 (DOJ order of succession)             -> civil_service_control
--   Executive Order 14444 (holiday closure, Dec 24, 2026)       -> econ_workers
-- The last two arrive with wave 25 (batch 8). Each delete is scoped to the
-- executive order row and is a no-op when that row is not present, so this
-- migration is safe whether or not wave 25 has been applied. If wave 25 is
-- applied AFTER this migration, its seed must already leave those two orders
-- unmapped (scripts/test-exec-seed.mjs fails if any executive mapping carries
-- a weight or if these orders are mapped again).
-- -----------------------------------------------------------------------------

DELETE FROM vr_measure_issues mi
 USING vr_measures m
 WHERE mi.measure_id = m.id
   AND m.measure_type = 'executive_order'
   AND m.chamber = 'executive'
   AND (
     (m.number = 'Executive Order 14371' AND mi.issue_key = 'econ_workers')
     OR (m.number = 'Executive Order 14441' AND mi.issue_key = 'civil_service_control')
     OR (m.number = 'Executive Order 14444' AND mi.issue_key = 'econ_workers')
   );
