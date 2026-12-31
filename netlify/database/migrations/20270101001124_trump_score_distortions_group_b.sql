-- Trump score distortions Group B (Dec 31, 2026):
-- Add missing PL 119-21 (OBBBA), EO 14248, PL 115-97 (TCJA), PL 116-136 (CARES),
-- and PL 119-27 (GENIUS Act) issue mappings; remove routine CARES and FY26 Ag
-- appropriations riders from snap_benefits.

DO $$
DECLARE
  m_id integer;
BEGIN
  -- Public Law 119-21: snap_benefits, debt_ceiling, no_tax_on_tips, remittance_restrictions
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Public Law 119-21' LIMIT 1;
  IF m_id IS NULL THEN SELECT id INTO m_id FROM vr_measures WHERE number = 'Public Law 119-21' LIMIT 1; END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'snap_benefits') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'snap_benefits', false, 'yea_opposes',
        'Title I, Subtitle A (Secs. 10101-10108) of Public Law 119-21 expands SNAP work requirements for able-bodied adults up to age 64, restricts state waivers, and shifts a share of benefit and administrative costs to states, cutting federal SNAP outlays by roughly $186 billion over ten years.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'debt_ceiling') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'debt_ceiling', false, 'yea_supports',
        'Section 72001 of Public Law 119-21 increases the statutory federal debt limit under 31 U.S.C. 3101(b) by $5 trillion.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'no_tax_on_tips') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'no_tax_on_tips', false, 'yea_supports',
        'Section 70201 of Public Law 119-21 establishes an above-the-line federal income tax deduction of up to $25,000 per year for qualified cash and charged tips for tax years 2025 through 2028.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'remittance_restrictions') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'remittance_restrictions', false, 'yea_supports',
        'Section 70604 of Public Law 119-21 levies a 1 percent federal excise tax on cash and similar remittance transfers sent from the United States to recipients abroad.');
    END IF;
  END IF;

  -- Executive Order 14248: proof_of_citizenship
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14248' LIMIT 1;
  IF m_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'proof_of_citizenship') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
    VALUES (m_id, 'proof_of_citizenship', false, 'yea_supports',
      'Section 2(a) of Executive Order 14248 directs the Election Assistance Commission to update the national mail voter registration form to require documentary proof of U.S. citizenship.');
  END IF;

  -- Public Law 115-97 (TCJA): national_debt
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Public Law 115-97' LIMIT 1;
  IF m_id IS NULL THEN SELECT id INTO m_id FROM vr_measures WHERE number = 'Public Law 115-97' LIMIT 1; END IF;
  IF m_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'national_debt') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
    VALUES (m_id, 'national_debt', false, 'yea_opposes',
      'Public Law 115-97 (Tax Cuts and Jobs Act of 2017) cut corporate and individual tax rates without offsetting spending cuts, adding an estimated $1.9 trillion to federal deficits over ten years.');
  END IF;

  -- Public Law 116-136 (CARES Act): national_debt
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Public Law 116-136' LIMIT 1;
  IF m_id IS NULL THEN SELECT id INTO m_id FROM vr_measures WHERE number = 'Public Law 116-136' LIMIT 1; END IF;
  IF m_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'national_debt') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
    VALUES (m_id, 'national_debt', false, 'yea_opposes',
      'Public Law 116-136 (CARES Act, March 27, 2020) enacted roughly $2.2 trillion in deficit-financed emergency pandemic spending, loans, and tax relief without offsets.');
  END IF;

  -- Public Law 119-27 (GENIUS Act): bitcoin_crypto_support
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Public Law 119-27' LIMIT 1;
  IF m_id IS NULL THEN SELECT id INTO m_id FROM vr_measures WHERE number = 'Public Law 119-27' LIMIT 1; END IF;
  IF m_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'bitcoin_crypto_support') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
    VALUES (m_id, 'bitcoin_crypto_support', false, 'yea_supports',
      'Public Law 119-27 (GENIUS Act, July 18, 2025) establishes the first federal legal framework for dollar-backed payment stablecoins under federal and state licensing rules.');
  END IF;
END $$;

-- Remove routine CARES and FY26 Ag appropriations riders from snap_benefits
DELETE FROM vr_measure_issues WHERE issue_key = 'snap_benefits' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Public Law 116-136');
DELETE FROM vr_measure_issues WHERE issue_key = 'snap_benefits' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Public Law 119-37');
