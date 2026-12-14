-- Rename the user-facing cut_spending topic label in provision descriptions
-- that already ran 20260923000000_vr_hr1_citation_integrity.sql. The issue key
-- is unchanged. No scoring column (weight, is_primary, support_meaning) is
-- touched. Safe to run twice: the second pass matches no rows.

UPDATE vr_measure_provisions
   SET description = replace(description,
                             'Cut Federal Spending & Reduce Debt',
                             'Cut Federal Spending & Waste')
 WHERE description LIKE '%Cut Federal Spending & Reduce Debt%';
