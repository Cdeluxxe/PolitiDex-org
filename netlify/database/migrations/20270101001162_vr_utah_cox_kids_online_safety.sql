-- ─────────────────────────────────────────────────────────────────────────────
-- vr_measures / vr_measure_issues / vr_positions — Utah Gov. Spencer Cox
-- Kids' online safety bills signed by Gov. Cox, mapped to kids_online_safety
-- ─────────────────────────────────────────────────────────────────────────────
-- Stance: Cox, Meet the Press, Dec. 31, 2023: "We're trying to make it safe for
-- our kids." https://www.nbcnews.com/meet-the-press/meet-press-december-31-2023-n1308240
-- kids_online_safety: "Require online platforms to protect children — safer
-- default settings, age checks and parent controls." yea_supports = protects minors.
--
--   2023GS H.B. 311 Social Media Usage Amendments, signed Mar. 23, 2023. yea_supports.
--   2023GS S.B. 152 Social Media Regulation Amendments, signed Mar. 23, 2023. yea_supports.
--   2024GS H.B. 464 Social Media Amendments, signed Mar. 13, 2024. yea_supports.
--   2024GS S.B. 89 Social Media Modifications, signed Jan. 19, 2024. Delays the
--     Social Media Regulation Act for companies from Mar. 1, 2024 to Oct. 1, 2024.
--     yea_opposes.
--   2024GS S.B. 194 Social Media Regulation Amendments, signed Mar. 13, 2024. yea_supports.
--   2025GS S.B. 142 App Store Accountability Act, signed Mar. 26, 2025. yea_supports.
--
--   2026GS H.B. 498 is not mapped: it adds pre-installed app requirements but
--   moves the app store and developer duties from May 6, 2026 to May 6, 2027,
--   so the enrolled text does not carry one direction.
-- Idempotent via NOT EXISTS / ON CONFLICT.
-- ─────────────────────────────────────────────────────────────────────────────

-- helper pattern repeated per bill

-- 2023GS H.B. 311 · Social Media Usage Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 311' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2023GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 311', 'Social Media Usage Amendments',
      'Social Media Usage Amendments', 'Enrolled text prohibits a social media company from using a design or feature that causes a minor to become addicted to its platform and gives minors a private right of action for harm from using it.', 'enacted', 'https://le.utah.gov/~2023/bills/static/HB0311.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2023GS', 'utahBill', 'HB0311'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'kids_online_safety') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'kids_online_safety', 80, false, 'yea_supports',
      'Enrolled text prohibits a social media company from using a design or feature that causes a minor to become addicted to its platform and gives minors a private right of action for harm from using it.', 'https://le.utah.gov/~2023/bills/static/HB0311.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'gov_signed', true, TIMESTAMPTZ '2023-03-23T00:00:00-07:00', 'https://le.utah.gov/~2023/bills/static/HB0311.html', 'Governor Signed · 2023-03-23 · le.utah.gov bill status action history')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- 2023GS S.B. 152 · Social Media Regulation Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 152' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2023GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 152', 'Social Media Regulation Amendments',
      'Social Media Regulation Amendments', 'Enrolled text requires social media companies to verify age and to get a parent or guardian''s consent before a Utah resident under 18 opens or keeps an account, and limits messaging, advertising and data collection on minors'' accounts.', 'enacted', 'https://le.utah.gov/~2023/bills/static/SB0152.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2023GS', 'utahBill', 'SB0152'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'kids_online_safety') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'kids_online_safety', 90, false, 'yea_supports',
      'Enrolled text requires social media companies to verify age and to get a parent or guardian''s consent before a Utah resident under 18 opens or keeps an account, and limits messaging, advertising and data collection on minors'' accounts.', 'https://le.utah.gov/~2023/bills/static/SB0152.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'gov_signed', true, TIMESTAMPTZ '2023-03-23T00:00:00-07:00', 'https://le.utah.gov/~2023/bills/static/SB0152.html', 'Governor Signed · 2023-03-23 · le.utah.gov bill status action history')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- 2024GS H.B. 464 · Social Media Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 464' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2024GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 464', 'Social Media Amendments',
      'Social Media Amendments', 'Enrolled text creates a private right of action for harms to minors from excessive social media use and bars waivers of those protections.', 'enacted', 'https://le.utah.gov/~2024/bills/static/HB0464.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2024GS', 'utahBill', 'HB0464'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'kids_online_safety') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'kids_online_safety', 60, false, 'yea_supports',
      'Enrolled text creates a private right of action for harms to minors from excessive social media use and bars waivers of those protections.', 'https://le.utah.gov/~2024/bills/static/HB0464.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'gov_signed', true, TIMESTAMPTZ '2024-03-13T00:00:00-07:00', 'https://le.utah.gov/~2024/bills/static/HB0464.html', 'Governor Signed · 2024-03-13 · le.utah.gov bill status action history')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- 2024GS S.B. 89 · Social Media Modifications
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 89' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2024GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 89', 'Social Media Modifications',
      'Social Media Modifications', 'Enrolled text delays the effective date of the Utah Social Media Regulation Act provisions that apply to social media companies from March 1, 2024 to October 1, 2024, postponing the minor-protection rules.', 'enacted', 'https://le.utah.gov/~2024/bills/static/SB0089.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2024GS', 'utahBill', 'SB0089'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'kids_online_safety') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'kids_online_safety', 40, false, 'yea_opposes',
      'Enrolled text delays the effective date of the Utah Social Media Regulation Act provisions that apply to social media companies from March 1, 2024 to October 1, 2024, postponing the minor-protection rules.', 'https://le.utah.gov/~2024/bills/static/SB0089.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'gov_signed', true, TIMESTAMPTZ '2024-01-19T00:00:00-07:00', 'https://le.utah.gov/~2024/bills/static/SB0089.html', 'Governor Signed · 2024-01-19 · le.utah.gov bill status action history')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- 2024GS S.B. 194 · Social Media Regulation Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 194' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2024GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 194', 'Social Media Regulation Amendments',
      'Social Media Regulation Amendments', 'Enrolled text requires social media companies to verify a new account holder''s age and requires maximum default privacy settings, parental supervision tools and verifiable parental consent on Utah minors'' accounts.', 'enacted', 'https://le.utah.gov/~2024/bills/static/SB0194.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2024GS', 'utahBill', 'SB0194'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'kids_online_safety') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'kids_online_safety', 85, false, 'yea_supports',
      'Enrolled text requires social media companies to verify a new account holder''s age and requires maximum default privacy settings, parental supervision tools and verifiable parental consent on Utah minors'' accounts.', 'https://le.utah.gov/~2024/bills/static/SB0194.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'gov_signed', true, TIMESTAMPTZ '2024-03-13T00:00:00-07:00', 'https://le.utah.gov/~2024/bills/static/SB0194.html', 'Governor Signed · 2024-03-13 · le.utah.gov bill status action history')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- 2025GS S.B. 142 · App Store Accountability Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 142' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2025GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 142', 'App Store Accountability Act',
      'App Store Accountability Act', 'Enrolled text requires app store providers to verify a user''s age category and to obtain parental consent for minor accounts, and bars enforcing contracts against minors without that consent.', 'enacted', 'https://le.utah.gov/~2025/bills/static/SB0142.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2025GS', 'utahBill', 'SB0142'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'kids_online_safety') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'kids_online_safety', 85, false, 'yea_supports',
      'Enrolled text requires app store providers to verify a user''s age category and to obtain parental consent for minor accounts, and bars enforcing contracts against minors without that consent.', 'https://le.utah.gov/~2025/bills/static/SB0142.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'gov_signed', true, TIMESTAMPTZ '2025-03-26T00:00:00-07:00', 'https://le.utah.gov/~2025/bills/static/SB0142.html', 'Governor Signed · 2025-03-26 · le.utah.gov bill status action history')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;
