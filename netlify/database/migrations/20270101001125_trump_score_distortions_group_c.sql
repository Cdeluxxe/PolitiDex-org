-- Trump score distortions Group C (Dec 31, 2026):
-- Remove routine appropriations riders and mismatched issue mappings, and map
-- EO 14148 Sec. 2(e) (revocation of EO 13989 ethics pledge) to lobbying_revolving_door.

DO $$
DECLARE
  m_id integer;
BEGIN
  -- Executive Order 14148 Sec. 2(e): lobbying_revolving_door (opposes)
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14148' LIMIT 1;
  IF m_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lobbying_revolving_door') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
    VALUES (m_id, 'lobbying_revolving_door', false, 'yea_opposes',
      'Section 2(e) of Executive Order 14148 revokes Executive Order 13989 of January 20, 2021 (Ethics Commitments by Executive Branch Personnel), ending the two-year post-employment lobbying ban and gift limits for executive appointees without issuing a replacement pledge.');
  END IF;
END $$;

-- Remove routine SNAP appropriations riders (Group B)
DELETE FROM vr_measure_issues WHERE issue_key = 'snap_benefits' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Public Law 116-136');
DELETE FROM vr_measure_issues WHERE issue_key = 'snap_benefits' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Public Law 119-37');

-- Remove routine Medicaid riders (PL 119-4, PL 119-75)
DELETE FROM vr_measure_issues WHERE issue_key = 'medicaid' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Public Law 119-4');
DELETE FROM vr_measure_issues WHERE issue_key = 'medicaid' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Public Law 119-75');

-- Remove unrelated national_debt mappings (EO 14196, EO 13893) and promote econ_growth on EO 14196
DELETE FROM vr_measure_issues WHERE issue_key = 'national_debt' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14196');
UPDATE vr_measure_issues SET is_primary = true WHERE issue_key = 'econ_growth' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14196');
DELETE FROM vr_measure_issues WHERE issue_key = 'national_debt' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13893');

-- Remove unrelated grant-lobbying memo from lobbying_revolving_door and promote gov_waste
DELETE FROM vr_measure_issues WHERE issue_key = 'lobbying_revolving_door' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 42691');
UPDATE vr_measure_issues SET is_primary = true WHERE issue_key = 'gov_waste' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 42691');

-- Remove routine LIHEAP and CA EPA waiver stretches from cost_living, and PL 119-4 from cut_spending
DELETE FROM vr_measure_issues WHERE issue_key = 'cost_living' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Public Law 119-75');
DELETE FROM vr_measure_issues WHERE issue_key = 'cost_living' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Public Law 119-16');
DELETE FROM vr_measure_issues WHERE issue_key = 'cost_living' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Public Law 119-17');
DELETE FROM vr_measure_issues WHERE issue_key = 'cut_spending' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Public Law 119-4');

-- Remove mismatched food_safety (EO 14276), social_security (EO 13890), and election_security (PL 116-136)
DELETE FROM vr_measure_issues WHERE issue_key = 'food_safety' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14276');
DELETE FROM vr_measure_issues WHERE issue_key = 'social_security' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13890');
DELETE FROM vr_measure_issues WHERE issue_key = 'election_security' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Public Law 116-136');
