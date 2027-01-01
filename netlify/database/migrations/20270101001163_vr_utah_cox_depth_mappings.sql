-- ─────────────────────────────────────────────────────────────────────────────
-- vr_measures / vr_measure_issues / vr_positions — Utah Gov. Spencer Cox
-- Depth sweep mappings and direction corrections:
--   1. 2025GS H.B. 300 Amendments to Election Law -> mail_voting (yea_opposes)
--   2. 2022GS H.B. 11 Student Eligibility in Interscholastic Activities -> trans_athletes (yea_opposes)
--   3. 2025GS H.B. 267 Public Sector Labor Union Amendments -> union_rights (yea_opposes)
--   4. 2025S2 H.B. 2001 Public Sector Labor Union Modification (signed Dec. 11, 2025)
--      -> union_rights (yea_supports, repeals H.B. 267 ban)
--   5. Direction fixes on judicial_check for 2025GS S.B. 296 (vetoed), S.B. 203 (signed),
--      and S.B. 204 (signed): all three narrow judicial independence or court checks
--      on state action (yea_opposes, not yea_supports).
-- Idempotent via NOT EXISTS / ON CONFLICT.
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. 2025GS H.B. 300 · Amendments to Election Law -> mail_voting (yea_opposes)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 300' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2025GS' LIMIT 1;
  IF m_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'mail_voting'
  ) THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (
      m_id, 'mail_voting', 1.0, false, 'yea_opposes',
      'Phases out Utah''s automatic universal vote-by-mail system starting in 2029, requiring voters to opt in to receive a mail ballot.',
      'https://le.utah.gov/~2025/bills/static/HB0300.html'
    );
  END IF;
END $$;

-- 2. 2022GS H.B. 11 · Student Eligibility in Interscholastic Activities -> trans_athletes (yea_opposes)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 11' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2022GS' LIMIT 1;
  IF m_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'trans_athletes'
  ) THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (
      m_id, 'trans_athletes', 1.0, false, 'yea_opposes',
      'Bars transgender girls from competing on female-designated public school interscholastic sports teams; Gov. Cox vetoed the bill on March 22, 2022.',
      'https://le.utah.gov/~2022/bills/static/HB0011.html'
    );
  END IF;
END $$;

-- 3. 2025GS H.B. 267 · Public Sector Labor Union Amendments -> union_rights (yea_opposes)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 267' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2025GS' LIMIT 1;
  IF m_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'union_rights'
  ) THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (
      m_id, 'union_rights', 1.0, true, 'yea_opposes',
      'Prohibits public employers in Utah from recognizing a labor union as a bargaining agent or entering collective bargaining agreements.',
      'https://le.utah.gov/~2025/bills/static/HB0267.html'
    );
  END IF;
END $$;

-- 4. 2025S2 H.B. 2001 · Public Sector Labor Union Modification (repeals H.B. 267 ban)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 2001' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2025S2' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES (
      'bill', NULL, 'utah house', 'H.B. 2001', 'Public Sector Labor Union Modification',
      'Public Sector Labor Union Modification',
      'Repeals H.B. 267 (2025), restoring public-sector employers'' authority to recognize unions and enter collective bargaining agreements with teachers, firefighters, police, and other public employees.',
      'enacted', 'https://le.utah.gov/~2025S2/bills/static/HB2001.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2025S2', 'utahBill', 'HB2001')
    )
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'union_rights') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (
      m_id, 'union_rights', 1.0, true, 'yea_supports',
      'Repeals the 2025 H.B. 267 ban on public-sector collective bargaining, restoring union recognition and bargaining rights for public employees.',
      'https://le.utah.gov/~2025S2/bills/static/HB2001.html'
    );
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed'
  ) THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, action_date, source_url, notes)
    VALUES (
      m_id, 'cox', 'gov_signed', true, '2025-12-11T00:00:00-07:00'::timestamptz,
      'https://governor.utah.gov/press/gov-cox-signs-three-bills-of-the-second-special-session-of-the-sixty-sixth-legislature/',
      'Signed Dec. 11, 2025 during the 2025 Second Special Session, repealing H.B. 267.'
    );
  END IF;
END $$;

-- 5. Direction corrections on judicial_check (S.B. 296, S.B. 203, S.B. 204)
-- Enrolled texts narrow judicial independence or court checks on state action -> yea_opposes.
UPDATE vr_measure_issues mi
   SET support_meaning = 'yea_opposes'
  FROM vr_measures m
 WHERE mi.measure_id = m.id
   AND mi.issue_key = 'judicial_check'
   AND mi.support_meaning = 'yea_supports'
   AND m.chamber = 'utah senate'
   AND m.external_ids->>'utahSession' = '2025GS'
   AND m.number IN ('S.B. 296', 'S.B. 203', 'S.B. 204');
