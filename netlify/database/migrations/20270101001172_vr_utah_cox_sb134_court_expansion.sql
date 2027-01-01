-- ─────────────────────────────────────────────────────────────────────────────
-- vr_measures / vr_measure_issues / vr_positions — Utah Gov. Spencer Cox
-- 2026GS S.B. 134 Court Amendments (Sen. Chris H. Wilson and Rep. Casey Snider)
-- Passed Jan. 30, 2026; signed Jan. 31, 2026.
-- judicial_check -> yea_opposes, weight 60 (same weight as 2025GS S.B. 296).
-- Mapping read from the enrolled text: https://le.utah.gov/Session/2026/bills/enrolled/SB0134.xml
-- Legislative context:
--   https://le.utah.gov/~2025S2/bills/enrolled/HJR201.xml
--   https://le.utah.gov/~2026/journal/h0001.txt
--   https://governor.utah.gov/press/gov-cox-announces-appointments-of-jay-jorgensen-and-stephen-dent-to-the-utah-supreme-court/
-- Idempotent via NOT EXISTS / ON CONFLICT.
-- pack-generation: derived — the inserted measure, issue and position rows move mappingVersion().
-- ─────────────────────────────────────────────────────────────────────────────

-- 2026GS S.B. 134 · Court Amendments -> judicial_check (yea_opposes)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 134' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES (
      'bill', NULL, 'utah senate', 'S.B. 134', 'Court Amendments',
      'Court Amendments',
      'Increases the Utah Supreme Court from five to seven justices and the Court of Appeals from seven to nine judges, adds one district judge each in the Third, Fourth, and Fifth Judicial Districts, and changes the timing rules for recruiting to fill judicial vacancies.',
      'enacted', 'https://le.utah.gov/~2026/bills/static/SB0134.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2026GS', 'utahBill', 'SB0134',
        'primeSponsor', 'Sen. Wilson, Chris H.', 'floorSponsor', 'Rep. Snider, Casey',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/Session/2026/bills/enrolled/SB0134.xml')
    )
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'judicial_check') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (
      m_id, 'judicial_check', 60, true, 'yea_opposes',
      'Section 2. Section 2 adds two Utah Supreme Court seats, increasing the court from five to seven justices, and the governor appoints the justices who fill them. After filling the two new seats, Gov. Cox had appointed five of the seven justices, giving the sitting governor a larger share of appointments to the court that reviews state action. The expansion followed the Legislature''s December 2025 H.J.R. 201, from the same two sponsors, which condemned the Supreme Court''s decisions in redistricting litigation; in January 2026 the chief justice told the Legislature that the Supreme Court had essentially no backlog. The bill also adds two Court of Appeals judges and three district judges (Sections 1 and 3), adjusts judicial recruitment timing (Section 4), and does not change the judicial appointment process or the court''s jurisdiction.',
      'https://le.utah.gov/Session/2026/bills/enrolled/SB0134.xml'
    );
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed'
  ) THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (
      m_id, 'cox', 'gov_signed', true, '2026-01-31T00:00:00-07:00'::timestamptz,
      'https://le.utah.gov/~2026/bills/static/SB0134.html',
      'Signed Jan. 31, 2026, one day after the Legislature passed S.B. 134 on Jan. 30, 2026. Governor Signed · 1/31/2026 11:30 PM · le.utah.gov bill status action history · action code GSIGN'
    );
  END IF;
END $$;
