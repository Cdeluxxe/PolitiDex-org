-- Executive Order 14216 only ordered policy recommendations on IVF, so its
-- ivf_access mapping is removed. The order stays on file, unmapped (Dec 29, 2026).

DELETE FROM vr_measure_issues WHERE issue_key = 'ivf_access' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14216');
DELETE FROM bill_section_issues WHERE issue_key = 'ivf_access' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14216'));
UPDATE vr_measure_provisions SET issue_key = NULL WHERE issue_key = 'ivf_access' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14216');
