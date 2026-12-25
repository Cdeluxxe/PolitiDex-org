-- Follow-up to 20270101001057_vr_utah_cox_gsl_pilot.sql.
-- That migration is already applied on the PR #1937 preview database, and its
-- H.B. 285 water insert is guarded by IF NOT EXISTS, so editing the earlier file
-- does not change a database that already ran it. This idempotent UPDATE flips
-- 2025GS H.B. 285's water mapping from yea_supports to yea_opposes.
-- water_storage and infrastructure stay yea_supports.

UPDATE vr_measure_issues
   SET support_meaning = 'yea_opposes'
 WHERE issue_key = 'water'
   AND support_meaning = 'yea_supports'
   AND measure_id IN (
     SELECT id FROM vr_measures
      WHERE number = 'H.B. 285'
        AND chamber = 'utah house'
        AND external_ids->>'utahSession' = '2025GS'
   )
   AND NOT EXISTS (
     SELECT 1 FROM vr_measure_issues already
      WHERE already.measure_id = vr_measure_issues.measure_id
        AND already.issue_key = 'water'
        AND already.support_meaning = 'yea_opposes'
   );
