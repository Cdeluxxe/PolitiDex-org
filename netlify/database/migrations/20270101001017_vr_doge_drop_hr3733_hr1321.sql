-- ────────────────────────────────────────────────────────────────────────────
-- DOGE topic: take H.R. 3733 and H.R. 1321 back out (data only, deletes two rows)
-- ────────────────────────────────────────────────────────────────────────────
-- WHY. Migration 20270101001013 (restored byte-for-byte to the version the preview
-- database first applied) created four introduced measures: H.R. 1145, H.R. 3026,
-- H.R. 3733 and H.R. 1321. Only the short titles of H.R. 3733 (Make DOGE Permanent
-- Act) and H.R. 1321 (Ending DOGE Conflicts Act) name DOGE; their bodies never do.
-- So they are out of the DOGE topic. 001013 is applied history and is never edited
-- (Netlify fails a deploy with "has been modified after being applied"), so this
-- new migration removes exactly those two rows. End state: H.R. 1145 and H.R. 3026
-- stay; H.R. 3733 and H.R. 1321 are gone.
--
-- WHAT IT DELETES. Only the vr_measures rows for 'H.R. 3733' and 'H.R. 1321' in the
-- 119th House, and only while they are still the untouched introduced bills 001013
-- wrote (status 'introduced', source Congress.gov). No other table is touched: 001013
-- wrote no vr_measure_issues, vr_positions or sponsorship rows for them. (Child tables
-- cascade on vr_measures.id, so anything attached later would go with the row; nothing is.)
--
-- MERGE ORDER. This is migration 20270101001017. Netlify DB rejects a migration that
-- sorts behind one already applied, so see the PR description for the order it needs
-- relative to 001014 (#1591), 001015 (#1592) and 001016 (#1593).
--
-- Idempotent: a second run deletes nothing.
--
-- pack-generation: derived — removing these rows moves mappingVersion() in
--   netlify/lib/vr-pack.ts the same way adding them did.

DELETE FROM vr_measures
 WHERE measure_type = 'bill'
   AND chamber = 'house'
   AND congress = 119
   AND number IN ('H.R. 3733', 'H.R. 1321')
   AND status = 'introduced'
   AND source_label = 'Congress.gov';
