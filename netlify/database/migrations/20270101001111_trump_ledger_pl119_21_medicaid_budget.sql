-- Trump promise ledger (Dec 28, 2026): map Public Law 119-21 to medicaid and
-- gov_balance as opposing actions. Additive only, no weight field.
--   medicaid: sections 71109, 71110, 71119 and 71120 cut back Medicaid coverage.
--   gov_balance: section 72001 raises the debt limit by $5 trillion.

DO $$
DECLARE
  m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Public Law 119-21' LIMIT 1;
  IF m_id IS NULL THEN
    SELECT id INTO m_id FROM vr_measures WHERE number = 'Public Law 119-21' LIMIT 1;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'medicaid') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'medicaid', false, 'yea_opposes',
        'Sections 71109 and 71110 end federal Medicaid money for refugees and other lawfully present immigrants without green cards, section 71119 requires expansion adults to show 80 hours a month of work, service or school or lose coverage, and section 71120 adds copays for some expansion adults.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_balance') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'gov_balance', false, 'yea_opposes',
        'Section 72001 raises the federal debt limit by $5 trillion, allowing $5 trillion more borrowing instead of a balanced budget.');
    END IF;
  END IF;
END $$;
