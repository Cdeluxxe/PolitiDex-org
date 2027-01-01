-- -----------------------------------------------------------------------------
-- Executive Enactment Record - wave 42: three Trump actions of December 31, 2026.
-- Cited to three individually approved White House presidential-action pages.
-- Temporary citations: once the Federal Register publishes an action, swap its
-- citation to the Federal Register in a forward migration; do not edit this one.
-- Curated source of truth: db/exec-action-seed.json. Inserts are guarded and
-- re-applying is a no-op. Issue mappings carry no weight.
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  m_id integer;
  pos  integer;
  u    text;
BEGIN
  -- 1. Presidential Memorandum, December 31, 2026, Communist Control Act and Cuba
  m_id := NULL; pos := NULL;
  u := 'https://www.whitehouse.gov/presidential-actions/2026/12/investigation-and-enforcement-of-the-communist-control-act-against-persons-and-organizations-involved-with-the-communist-cuban-regime/';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, December 31, 2026, Communist Control Act and Cuba' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, December 31, 2026, Communist Control Act and Cuba',
       'Investigation and Enforcement of the Communist Control Act Against Persons and Organizations Involved with the Communist Cuban Regime',
       'Investigation and Enforcement of the Communist Control Act Against Persons and Organizations Involved with the Communist Cuban Regime',
       'Directs the Attorney General to determine whether the Communist Control Act applies to people and organizations involved with the Cuban government and to prioritize enforcing that law against them.',
       NULL, TIMESTAMPTZ '2026-12-31T00:00:00Z', NULL, 'enacted',
       u, 'The White House — Presidential Memorandum of December 31, 2026, Investigation and Enforcement of the Communist Control Act Against Persons and Organizations Involved with the Communist Cuban Regime',
       '{"whitehouseTemporary": true, "citationSwap": "Temporary citation: read from the White House text because no Federal Register citation or document number was published as of January 1, 2027. Once the Federal Register publishes this action, replace this citation with the Federal Register citation and published document number in a forward migration, and update the seed and generated data to match."}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cuba_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'cuba_policy', true, 'yea_supports', 'Section 2 directs the Attorney General, after consulting with the Assistant to the President for National Security Affairs and heads of relevant agencies, to determine whether liability under the Communist Control Act may lie against persons and organizations involved with the Communist Cuban regime, and to prioritize enforcement against them as appropriate and in accordance with applicable law, including all constitutional guarantees. Section 1 ties this directive to the conduct it attributes to the Government of Cuba.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-12-31T00:00:00Z', u, 'Signed on December 31, 2026. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-12-31T00:00:00Z', 'Issued by the President and published by the White House', 'The White House — Presidential Memorandum of December 31, 2026, Investigation and Enforcement of the Communist Control Act Against Persons and Organizations Involved with the Communist Cuban Regime', u, 'Signed and published by the White House on December 31, 2026. The Federal Register had not published it when this record was added. This describes the signed document and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-12-31T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 2. Proclamation, December 31, 2026, Canadian Automobile Imports
  m_id := NULL; pos := NULL;
  u := 'https://www.whitehouse.gov/presidential-actions/2026/12/strengthening-actions-taken-to-adjust-imports-of-automobiles-and-their-parts-into-the-united-states/';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation, December 31, 2026, Canadian Automobile Imports' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation, December 31, 2026, Canadian Automobile Imports',
       'Strengthening Actions Taken to Adjust Imports of Automobiles and Their Parts into the United States',
       'Strengthening Actions Taken to Adjust Imports of Automobiles and Their Parts into the United States',
       'Raises the additional tariff to 35 percent on certain Canadian passenger vehicles and core automobile parts, in response to Canadian tariffs on United States products.',
       NULL, TIMESTAMPTZ '2026-12-31T00:00:00Z', NULL, 'enacted',
       u, 'The White House — Proclamation of December 31, 2026, Strengthening Actions Taken to Adjust Imports of Automobiles and Their Parts into the United States',
       '{"whitehouseTemporary": true, "citationSwap": "Temporary citation: read from the White House text because no Federal Register citation or document number was published as of January 1, 2027. Once the Federal Register publishes this action, replace this citation with the Federal Register citation and published document number in a forward migration, and update the seed and generated data to match."}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'tariffs_growth', true, 'yea_supports', 'Clause (1) increases the additional ad valorem duty under Proclamation 10908 to 35 percent on listed passenger vehicles that are products of Canada, and clause (2) increases it to 35 percent on listed Canadian core automobile parts. For USMCA qualifying vehicles and parts, the duty applies only to non-United States content. Paragraph 5 records that Canada''s tariffs on United States automobiles have impaired the effectiveness of measures to strengthen the United States automobile sector, and paragraph 8 records the President''s determination.', u);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'econ_trade', false, 'yea_supports', 'Paragraphs 5 and 6 describe the decline in United States automobile exports to Canada and the effect on domestic production, and paragraphs 5 through 7 explain the purpose of adjusting the tariff regime. Clauses (1) and (2) set the 35 percent duties, and clause (3) defines how United States content is calculated for parts.', u);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'tariffs_prices', false, 'yea_opposes', 'Clauses (1) and (2) set 35 percent additional duties that apply in addition to any other duties, taxes, fees, exactions and charges. Only USMCA qualifying Canadian vehicles and core parts receive the deduction for United States content, with the parts calculation set out in clause (3).', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-12-31T00:00:00Z', u, 'Signed on December 31, 2026. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-12-31T00:00:00Z', 'Issued by the President and published by the White House', 'The White House — Proclamation of December 31, 2026, Strengthening Actions Taken to Adjust Imports of Automobiles and Their Parts into the United States', u, 'Signed and published by the White House on December 31, 2026. The new duties take effect on a date set by a Federal Register notice from the Commerce Department, no later than one week after that notice is published. The Federal Register had not published it when this record was added. This describes the signed document and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-12-31T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 3. Proclamation, December 31, 2026, Automotive Manufacturing Investment
  m_id := NULL; pos := NULL;
  u := 'https://www.whitehouse.gov/presidential-actions/2026/12/further-strengthening-american-automotive-manufacturing-and-adjusting-imports-of-automobiles-and-automobile-parts-into-the-united-states/';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation, December 31, 2026, Automotive Manufacturing Investment' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation, December 31, 2026, Automotive Manufacturing Investment',
       'Further Strengthening American Automotive Manufacturing and Adjusting Imports of Automobiles and Automobile Parts into the United States',
       'Further Strengthening American Automotive Manufacturing and Adjusting Imports of Automobiles and Automobile Parts into the United States',
       'Creates a Commerce Department program offering reduced tariffs to companies that expand automobile and automobile engine production in the United States and commit to using more American-made core parts.',
       NULL, TIMESTAMPTZ '2026-12-31T00:00:00Z', NULL, 'enacted',
       u, 'The White House — Proclamation of December 31, 2026, Further Strengthening American Automotive Manufacturing and Adjusting Imports of Automobiles and Automobile Parts into the United States',
       '{"whitehouseTemporary": true, "citationSwap": "Temporary citation: read from the White House text because no Federal Register citation or document number was published as of January 1, 2027. Once the Federal Register publishes this action, replace this citation with the Federal Register citation and published document number in a forward migration, and update the seed and generated data to match."}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'econ_trade', true, 'yea_supports', 'Clause (1) directs the Secretary of Commerce to establish a program to incentivize investments that result in a net increase in United States production capacity for automobiles and automobile engines. Clause (1)(a) requires expansion plans to include commitments to increase sourcing of United States core parts and not to idle or reduce existing United States production capacity. Clause (1)(c) grants approved companies reduced duty rates, and clause (1)(d) makes those benefits subject to monitoring and enforcement.', u);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'econ_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'econ_growth', false, 'yea_supports', 'Paragraphs 5 and 6 describe and adopt the recommendation to tie tariff adjustments to commitments to increase domestic production capacity. Clause (1) covers new manufacturing facilities and expansions of existing ones, clause (1)(b) sets out factors for approving expansion plans, and clause (1)(c) limits the benefits to the period of construction and establishment of additional United States production.', u);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'tariffs_prices', false, 'yea_supports', 'Clause (1)(c) sets a reduced duty rate for approved companies of either 10 percent, inclusive of applicable Column 1 and section 232 duties, or 20 percent on the non-United States content of USMCA qualifying automobiles. It also allows the Secretary to authorize imports of necessary production equipment without otherwise applicable section 232 duties. Clause (1)(d) allows these benefits to be suspended or rescinded if a company materially deviates from its plan.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-12-31T00:00:00Z', u, 'Signed on December 31, 2026. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-12-31T00:00:00Z', 'Issued by the President and published by the White House', 'The White House — Proclamation of December 31, 2026, Further Strengthening American Automotive Manufacturing and Adjusting Imports of Automobiles and Automobile Parts into the United States', u, 'Signed and published by the White House on December 31, 2026. The Federal Register had not published it when this record was added. This describes the signed document and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-12-31T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

END $$;
