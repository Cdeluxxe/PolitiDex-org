-- 20270101001089_insurer_subsidy_distortion_add_mappings.sql
-- Additive-only migration:
-- 1. Register canonical issue key 'insurer_subsidy_distortion' in vr_issue_tree.
-- 2. Add audited executive action mappings (NO weight field — direction only).
-- 3. Map bills/votes that clearly touch insurer-paid ACA premium subsidies to
--    'insurer_subsidy_distortion'.

DO $$
DECLARE
  m_id integer;
BEGIN
  IF to_regclass('public.vr_issue_tree') IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_issue_tree WHERE issue_key = 'insurer_subsidy_distortion') THEN
      INSERT INTO vr_issue_tree (issue_key, parent_key, core_key, depth, sort_order, label, description)
      VALUES (
        'insurer_subsidy_distortion',
        NULL,
        'healthcare',
        1,
        155,
        '📉 Insurer Subsidy Market Distortion',
        'Curb or reform federal premium subsidies paid straight to health insurers out of concern that they prop up or inflate premiums and distort the insurance market.'
      );
    END IF;
  END IF;

  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13877' LIMIT 1;
  IF m_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'health_price_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
    VALUES (m_id, 'health_price_transparency', true, 'yea_supports',
      'Section 3 directs HHS to require hospitals to publicly post standard charge information, including negotiated rates, in an easy-to-understand format.');
  END IF;

  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14221' LIMIT 1;
  IF m_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'health_price_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
    VALUES (m_id, 'health_price_transparency', true, 'yea_supports',
      'Section 2 directs agencies to rapidly implement and enforce the healthcare price transparency regulations originally issued under EO 13877.');
  END IF;

  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13813' LIMIT 1;
  IF m_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'insurer_subsidy_distortion') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
    VALUES (m_id, 'insurer_subsidy_distortion', false, 'yea_supports',
      'Section 1 states that individual-market premiums roughly doubled since 2013 under the ACA and directs Labor, Treasury, and HHS to expand alternatives outside subsidized exchange plans.');
  END IF;

  SELECT id INTO m_id FROM vr_measures WHERE number = 'Public Law 119-21' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'aca_subsidies') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'aca_subsidies', false, 'yea_opposes',
        'Title VII reconciliation provisions tighten ACA marketplace premium tax credit eligibility and recapture rules, carried out in the 2027 CMS Notice of Benefit and Payment Parameters (91 FR 29526).');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'insurer_subsidy_distortion') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'insurer_subsidy_distortion', false, 'yea_supports',
        'Title VII reconciliation provisions narrow taxpayer-funded premium tax credit payments flowing to marketplace insurers under the ACA.');
    END IF;
  END IF;

  FOR m_id IN
    SELECT id FROM vr_measures
     WHERE (congress = 117 AND number IN ('H.R. 1319', 'H.R. 5376'))
        OR (congress = 119 AND number IN ('H.R. 191', 'S.J.Res. 197'))
  LOOP
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'insurer_subsidy_distortion') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'insurer_subsidy_distortion', false, 'yea_opposes',
        'Expands or preserves federal ACA marketplace premium tax credits paid directly to insurers, opposing efforts to curb insurer-paid premium subsidies.');
    END IF;
  END LOOP;
END $$;
