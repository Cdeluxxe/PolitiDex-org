-- H.R. 2347 (119th): the row created by vote ingest still carries the title of its
-- first text and a pending status. Congress.gov now titles it the Bipartisan American
-- Affordability and Jobs Act of 2026, Public Law 119-155, signed 2026-12-03.
UPDATE vr_measures SET title = 'Bipartisan American Affordability and Jobs Act of 2026',
  short_title = 'Bipartisan American Affordability and Jobs Act of 2026', status = 'enacted', updated_at = now()
 WHERE congress = 119 AND chamber = 'house' AND number = 'H.R. 2347'
   AND (title <> 'Bipartisan American Affordability and Jobs Act of 2026' OR status <> 'enacted');
