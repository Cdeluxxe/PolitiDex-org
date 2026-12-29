-- Trump promise ledger (Dec 28, 2026): map existing executive actions to the new
-- stated-card issue keys so those cards can be tested. Additive only, no weight field.
--   national_monuments_heritage: EO 13934, EO 13978 (National Garden of American Heroes), EO 14172 (Mount McKinley).
--   chronic_disease_research: EO 14212 (Make America Healthy Again Commission).
--   guantanamo_detention: EO 13823 (keeps the Guantanamo Bay detention facilities open).
--   hbcu_funding: EO 13779 and EO 14283 (White House Initiative on HBCUs).
--   cuba_policy: the June 30, 2025 NSPM-5 reissuance (90 FR 38913), EO 14380 and EO 14404.
--   bitcoin_crypto_support: EO 14233, EO 14178, EO 14330 and EO 14405.
-- Sources: Federal Register texts. Migration number 1114 leaves 1113 for the formal-notes fix.

DO $$
DECLARE
  m_id integer;
BEGIN

  -- Executive Order 13934: Building and Rebuilding Monuments to American Heroes
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13934' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'national_monuments_heritage') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'national_monuments_heritage', false, 'yea_supports', 'Made it federal policy to establish a National Garden of American Heroes, a park of statues honoring figures from American history, and created a task force to plan it.');
    END IF;
  END IF;

  -- Executive Order 13978: Building the National Garden of American Heroes
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13978' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'national_monuments_heritage') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'national_monuments_heritage', false, 'yea_supports', 'Moved ahead with building the National Garden of American Heroes, named the Americans to be honored with statues there, and told the Interior Secretary to pick a site and start construction.');
    END IF;
  END IF;

  -- Executive Order 14172: Restoring Names That Honor American Greatness
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14172' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'national_monuments_heritage') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'national_monuments_heritage', false, 'yea_supports', 'Restored the name Mount McKinley to North America''s highest peak, reversing the 2015 change to Denali.');
    END IF;
  END IF;

  -- Executive Order 14212: Establishing the President's Make America Healthy Again Commission
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14212' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'chronic_disease_research') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'chronic_disease_research', false, 'yea_supports', 'Created the Make America Healthy Again Commission and charged it with studying the rise in childhood chronic disease and its causes, then recommending ways to end it.');
    END IF;
  END IF;

  -- Executive Order 13823: Protecting America Through Lawful Detention of Terrorists
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13823' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'guantanamo_detention') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'guantanamo_detention', false, 'yea_supports', 'Revoked the 2009 order to close the Guantanamo Bay detention facilities, kept detention operations going, and allowed more detainees to be sent there when lawful and necessary.');
    END IF;
  END IF;

  -- Executive Order 13779: White House Initiative To Promote Excellence and Innovation at Historically Black Colleges and Universities
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13779' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'hbcu_funding') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'hbcu_funding', false, 'yea_supports', 'Created a White House Initiative on Historically Black Colleges and Universities to strengthen those schools and help them get more federal support.');
    END IF;
  END IF;

  -- Executive Order 14283: White House Initiative To Promote Excellence and Innovation at Historically Black Colleges and Universities
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14283' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'hbcu_funding') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'hbcu_funding', false, 'yea_supports', 'Reestablished the White House Initiative on Historically Black Colleges and Universities and directed agencies to help HBCUs receive the maximum federal funding available to them.');
    END IF;
  END IF;

  -- Presidential Memorandum, 90 FR 38913: Reissuance of and Amendments to National Security Presidential Memorandum 5 on Strengthening the Policy of the United States Toward Cuba
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 38913' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cuba_policy') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'cuba_policy', false, 'yea_supports', 'Reissued and tightened the policy of pressure on Cuba''s government, backing the economic embargo, enforcing the ban on tourism to Cuba, and restricting financial transactions and travel that fund the regime.');
    END IF;
  END IF;

  -- Executive Order 14380: Addressing Threats to the United States by the Government of Cuba
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14380' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cuba_policy') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'cuba_policy', false, 'yea_supports', 'Declared a national emergency over the Government of Cuba and set up tariffs on goods from any country that sells or supplies oil to Cuba.');
    END IF;
  END IF;

  -- Executive Order 14404: Imposing Sanctions on Those Responsible for Repression in Cuba and for Threats to United States National Security and Foreign Policy
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14404' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cuba_policy') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'cuba_policy', false, 'yea_supports', 'Authorized blocking sanctions on people tied to the Cuban government, its key economic sectors, human rights abuses, or corruption, and barred them from entering the United States.');
    END IF;
  END IF;


  -- Bitcoin & crypto adoption (bitcoin_crypto_support), Dec 28, 2026: pro-crypto-adoption
  -- executive actions already mapped to crypto_cbdc also map to the Bitcoin child key as advances.
  -- EO 14178 keeps its crypto_cbdc mapping. Sources: Federal Register texts.

  -- Executive Order 14233: Establishment of the Strategic Bitcoin Reserve and United States Digital Asset Stockpile
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14233' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'bitcoin_crypto_support') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'bitcoin_crypto_support', false, 'yea_supports', 'Created a Strategic Bitcoin Reserve to hold bitcoin the government obtained through forfeitures as a reserve asset of the United States, and a separate stockpile for its other digital assets.');
    END IF;
  END IF;

  -- Executive Order 14178: Strengthening American Leadership in Digital Financial Technology
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14178' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'bitcoin_crypto_support') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'bitcoin_crypto_support', false, 'yea_supports', 'Made it federal policy to support the growth and use of digital assets, including protecting people''s ability to use public blockchains, mine and validate, and hold their own crypto.');
    END IF;
  END IF;

  -- Executive Order 14330: Democratizing Access to Alternative Assets for 401(k) Investors
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14330' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'bitcoin_crypto_support') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'bitcoin_crypto_support', false, 'yea_supports', 'Opened the way for 401(k) and other retirement plans to invest in alternative assets, including funds that invest in digital assets.');
    END IF;
  END IF;

  -- Executive Order 14405: Integrating Financial Technology Innovation Into Regulatory Frameworks
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14405' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'bitcoin_crypto_support') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'bitcoin_crypto_support', false, 'yea_supports', 'Directed federal regulators to update rules so digital assets can be integrated into traditional financial services and payment systems.');
    END IF;
  END IF;

END $$;
