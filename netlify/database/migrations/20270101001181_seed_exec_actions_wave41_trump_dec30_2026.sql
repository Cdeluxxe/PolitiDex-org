-- -----------------------------------------------------------------------------
-- Executive Enactment Record - wave 41: four Trump actions of December 30, 2026.
-- Cited to four individually approved White House presidential-action pages.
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
  -- 1. Proclamation, December 30, 2026, African Growth and Opportunity Act - To Take Certain Actions Under the African Growth and Opportunity Act and for Other Purposes
  m_id := NULL; pos := NULL;
  u := 'https://www.whitehouse.gov/presidential-actions/2026/12/to-take-certain-actions-under-the-african-growth-and-opportunity-act-and-for-other-purposes/';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation, December 30, 2026, African Growth and Opportunity Act' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation, December 30, 2026, African Growth and Opportunity Act',
       'To Take Certain Actions Under the African Growth and Opportunity Act and for Other Purposes',
       'To Take Certain Actions Under the African Growth and Opportunity Act and for Other Purposes',
       'Extends duty-free trade under Congress''s extension of the African Growth and Opportunity Act, as well as duty-free trade with Haiti, through December 31, 2028; ends duty-free preferences for Rwanda and South Africa starting January 1, 2027, reversing their designation under Proclamation 7350; and extends duty-free quotas for certain Israeli agricultural products through December 31, 2027.',
       NULL, TIMESTAMPTZ '2026-12-30T00:00:00Z', NULL, 'enacted',
       u, 'The White House — Proclamation of December 30, 2026, To Take Certain Actions Under the African Growth and Opportunity Act and for Other Purposes',
       '{"whitehouseTemporary": true, "citationSwap": "Temporary citation: read from the White House text because no Federal Register citation or document number was published as of December 31, 2026. Once the Federal Register publishes this action, replace this citation with the Federal Register citation and published document number in a forward migration, and update the seed and generated data to match."}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-12-30T00:00:00Z', u, 'Signed on December 30, 2026. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-12-30T00:00:00Z', 'Issued by the President and published by the White House', 'The White House — Proclamation of December 30, 2026, To Take Certain Actions Under the African Growth and Opportunity Act and for Other Purposes', u, 'Signed and published by the White House on December 30, 2026. The change for Rwanda and South Africa takes effect January 1, 2027. The Federal Register had not published it when this record was added. This describes the signed document and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-12-30T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 2. Proclamation, December 30, 2026, Copper Imports - Further Strengthening Actions Taken to Adjust Imports of Copper into the United States
  m_id := NULL; pos := NULL;
  u := 'https://www.whitehouse.gov/presidential-actions/2026/12/further-strengthening-actions-taken-to-adjust-imports-of-copper-into-the-united-states/';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation, December 30, 2026, Copper Imports' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation, December 30, 2026, Copper Imports',
       'Further Strengthening Actions Taken to Adjust Imports of Copper into the United States',
       'Further Strengthening Actions Taken to Adjust Imports of Copper into the United States',
       'Adds a 15 percent tariff on imported refined copper starting January 1, 2027, rising to 30 percent on January 1, 2028, expanding the copper tariffs first set by Proclamation 10962 to boost U.S. refining.',
       NULL, TIMESTAMPTZ '2026-12-30T00:00:00Z', NULL, 'enacted',
       u, 'The White House — Proclamation of December 30, 2026, Further Strengthening Actions Taken to Adjust Imports of Copper into the United States',
       '{"whitehouseTemporary": true, "citationSwap": "Temporary citation: read from the White House text because no Federal Register citation or document number was published as of December 31, 2026. Once the Federal Register publishes this action, replace this citation with the Federal Register citation and published document number in a forward migration, and update the seed and generated data to match."}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'tariffs_growth', true, 'yea_supports', 'Clauses 1 and 2 impose additional duties of 15 percent from January 1, 2027 and 30 percent from January 1, 2028 on refined copper imports. Paragraphs 1 through 5 describe the earlier duties under Proclamation 10962, as modified by Proclamations 11021 and 11032, and the goal of increasing domestic copper refinery production.', u);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'econ_trade', false, 'yea_supports', 'Paragraph 4 records the finding that U.S. copper refinery production must increase more quickly to reduce reliance on imports. Clauses 1 and 2 add the refined-copper duties on top of other applicable duties, and clause 12 requires importers to report where covered copper was smelted and cast.', u);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'tariffs_prices', false, 'yea_opposes', 'Clauses 1 and 2 impose duties in addition to other duties on refined copper. Clauses 9 and 10 limit manufacturing drawback to qualifying copper products from listed trade agreement partners, which leaves most importers paying the full additional duty.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-12-30T00:00:00Z', u, 'Signed on December 30, 2026. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-12-30T00:00:00Z', 'Issued by the President and published by the White House', 'The White House — Proclamation of December 30, 2026, Further Strengthening Actions Taken to Adjust Imports of Copper into the United States', u, 'Signed and published by the White House on December 30, 2026. The 15 percent tariff takes effect January 1, 2027, and the 30 percent tariff takes effect January 1, 2028. The Federal Register had not published it when this record was added. This describes the signed document and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-12-30T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 3. Executive Order, December 30, 2026, Somalia - Addressing Threats to the United States Posed by the Situation in Somalia
  m_id := NULL; pos := NULL;
  u := 'https://www.whitehouse.gov/presidential-actions/2026/12/addressing-threats-to-the-united-states-posed-by-the-situation-in-somalia/';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order, December 30, 2026, Somalia' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order, December 30, 2026, Somalia',
       'Addressing Threats to the United States Posed by the Situation in Somalia',
       'Addressing Threats to the United States Posed by the Situation in Somalia',
       'Bans sending money to Somalia from or through the United States, adding to the narrower sanctions of Executive Orders 13536 and 13620, with exceptions for U.S. government business and for aid and trade approved by the Treasury Department.',
       NULL, TIMESTAMPTZ '2026-12-30T00:00:00Z', NULL, 'enacted',
       u, 'The White House — Executive Order of December 30, 2026, Addressing Threats to the United States Posed by the Situation in Somalia',
       '{"whitehouseTemporary": true, "citationSwap": "Temporary citation: read from the White House text because no Federal Register citation or document number was published as of December 31, 2026. Once the Federal Register publishes this action, replace this citation with the Federal Register citation and published document number in a forward migration, and update the seed and generated data to match."}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'remittance_restrictions') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'remittance_restrictions', true, 'yea_supports', 'Section 2(a) prohibits any payment or transfer of funds, directly or indirectly, to Somalia from or through the United States, or by a U.S. person. Section 2(b) exempts official U.S. government business and humanitarian assistance or commercial activities authorized by the Treasury Secretary in consultation with the Secretary of State.', u);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'counterterrorism') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'counterterrorism', false, 'yea_supports', 'Section 1 describes funds from remittances and foreign aid reaching al-Shabaab, a designated Foreign Terrorist Organization. Section 2 prohibits payments and transfers to Somalia, subject to listed exceptions, and section 6 keeps the earlier measures under Executive Orders 13536 and 13620 in place.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-12-30T00:00:00Z', u, 'Signed on December 30, 2026. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-12-30T00:00:00Z', 'Issued by the President and published by the White House', 'The White House — Executive Order of December 30, 2026, Addressing Threats to the United States Posed by the Situation in Somalia', u, 'Signed and published by the White House on December 30, 2026. The Federal Register had not published it when this record was added. This describes the signed document and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-12-30T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 4. Joint Declaration, December 30, 2026, Shield of the Americas on Cuba - Joint Declaration by the Shield of the Americas on Cuba
  m_id := NULL; pos := NULL;
  u := 'https://www.whitehouse.gov/presidential-actions/2026/12/joint-declaration-by-the-shield-of-the-americas-on-cuba/';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Joint Declaration, December 30, 2026, Shield of the Americas on Cuba' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Joint Declaration, December 30, 2026, Shield of the Americas on Cuba',
       'Joint Declaration by the Shield of the Americas on Cuba',
       'Joint Declaration by the Shield of the Americas on Cuba',
       'Expresses concern about reported drone and missile development in Cuba and calls on Cuba''s government to avoid escalating violence against its own people or the participating countries. It changes no U.S. policy.',
       NULL, TIMESTAMPTZ '2026-12-30T00:00:00Z', NULL, 'enacted',
       u, 'The White House — Joint Declaration by the Shield of the Americas on Cuba, December 30, 2026',
       '{"whitehouseTemporary": true, "citationSwap": "Temporary citation to the White House text of the joint declaration. If this declaration is published in the Federal Register or the Daily Compilation of Presidential Documents, replace this citation with that official publication in a forward migration, and update the seed and generated data to match."}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-12-30T00:00:00Z', u, 'Joined the Shield of the Americas declaration on December 30, 2026, with other participating countries.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-12-30T00:00:00Z', 'Issued jointly by the participating heads of state and published by the White House', 'The White House — Joint Declaration by the Shield of the Americas on Cuba, December 30, 2026', u, 'Issued and published by the White House on December 30, 2026. The declaration expresses concern and calls on Cuba''s government to avoid escalating violence; it changes no U.S. policy. This describes the published declaration and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-12-30T00:00:00Z')
       AND pos IS NOT NULL;

  END IF;

END $$;
