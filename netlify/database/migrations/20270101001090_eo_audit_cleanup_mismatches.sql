-- 20270101001090_eo_audit_cleanup_mismatches.sql
-- Corrective migration:
-- 1. Update aca_subsidies description in vr_issue_tree (Treasury pays insurer
--    directly, not doctors) and clear its broad healthcare_costs parent.
-- 2. Remove 6 audited executive action issue mismatches (preamble-only or wrong
--    narrow issue) and fix the inverted direction on EO 14270.

DO $$
BEGIN
  IF to_regclass('public.vr_issue_tree') IS NOT NULL THEN
    UPDATE vr_issue_tree
       SET parent_key = NULL,
           description = 'Extend the enhanced Affordable Care Act premium tax credits for eligible households buying marketplace plans; Treasury pays the credit straight to their insurer to lower the monthly premium (it does not go to doctors).'
     WHERE issue_key = 'aca_subsidies';
  END IF;

  DELETE FROM vr_measure_issues
   WHERE (measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14253') AND issue_key = 'trans_athletes')
      OR (measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14213') AND issue_key = 'national_debt')
      OR (measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14395') AND issue_key IN ('medicaid', 'snap_benefits', 'child_care'))
      OR (measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14408') AND issue_key = 'lands_keep_public');

  UPDATE vr_measure_issues
     SET support_meaning = 'yea_opposes'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14270')
     AND issue_key = 'building_appliance_efficiency';
END $$;
