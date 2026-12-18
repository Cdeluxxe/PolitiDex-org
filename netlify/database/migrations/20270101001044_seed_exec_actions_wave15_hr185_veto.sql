-- ─────────────────────────────────────────────────────────────────────────────
-- Wave 15 executive-action seed: President Donald Trump's December 16, 2026
-- veto of H.R. 185 (119th Congress) — Epstein Files Transparency Act II,
-- overridden by both chambers of Congress on December 17, 2026.
--
-- ADDITIVE AND IDEMPOTENT. H.R. 185 and its two issue mappings
-- (epstein_files_transparency and gov_transparency, zero weights) were already
-- inserted by migration 20270101001042_vr_dec_2026_bills_batch1.sql. This
-- migration ensures the measure and issue rows exist if run in isolation, then
-- adds President Trump's veto position (vr_positions, action_type = 'vetoed',
-- supports = false) and its overridden standing row (vr_exec_action_status,
-- status = 'overridden', effective_at = 2026-12-17).
--
-- Sources (primary congressional hosts only):
--   · Bill & veto action: https://www.congress.gov/bill/119th-congress/house-bill/185
--   · All congressional actions: https://www.congress.gov/bill/119th-congress/house-bill/185/all-actions
--   · House override (Roll No. 379, 415-5): https://clerk.house.gov/evs/2026/roll379.xml
-- ─────────────────────────────────────────────────────────────────────────────

DO $$
DECLARE
  m_185 integer;
  pos   integer;
  u     text := 'https://www.congress.gov/bill/119th-congress/house-bill/185';
BEGIN
  -- 1. Locate H.R. 185 (119th Congress) — already created by migration 20270101001042.
  SELECT id INTO m_185
    FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119
     AND number = 'H.R. 185'
   LIMIT 1;

  IF m_185 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       introduced_date, status, source_url, source_label, external_ids)
    VALUES
      ('bill', 119, 'house', 'H.R. 185',
       'Epstein Files Transparency Act II',
       'Epstein Files Transparency Act II (H.R. 185)',
       'Amends the Epstein Files Transparency Act (Public Law 119-38) to let a State attorney general, district attorney or other authorized State officer, a victim, and a Member of Congress sue the Attorney General over withheld or redacted Epstein records; gives victims access to their own unredacted records, bars privilege claims as grounds to withhold, and sets penalties for officials who conceal or falsify records.',
       DATE '2025-01-03', 'enacted',
       u, 'Congress.gov',
       '{"billType":"hr","billNumber":"185","congress":"119","documentId":"H.R. 185 (119th Congress)"}'::jsonb)
    RETURNING id INTO m_185;
  END IF;

  IF m_185 IS NOT NULL THEN
    -- Ensure both issue mappings exist (no weights, no primary labels).
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_185 AND issue_key = 'epstein_files_transparency' AND support_meaning = 'yea_supports') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, support_meaning, rationale, source_url)
      VALUES
        (m_185, 'epstein_files_transparency', 'yea_supports',
         'H.R. 185 amends the Epstein Files Transparency Act (Public Law 119-38) so a State attorney general, district attorney or other authorized State officer, a victim, and a Member of Congress may sue the Attorney General over withheld or redacted Epstein records. Because the measure expands mandatory disclosure of the Epstein files, it advances this issue; the record engine inverts a blocking action so the veto itself reads against it.',
         u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_185 AND issue_key = 'gov_transparency' AND support_meaning = 'yea_supports') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, support_meaning, rationale, source_url)
      VALUES
        (m_185, 'gov_transparency', 'yea_supports',
         'Section 2 of H.R. 185 creates a judicial enforcement mechanism allowing State attorneys general, victims, and Members of Congress to challenge withheld or redacted Department of Justice records and bars common-law privileges as grounds to withhold them. Because the measure compels executive-branch disclosure, it advances government transparency; the record engine inverts a blocking action so the veto itself reads against it.',
         u);
    END IF;

    -- 2. President Trump's December 16, 2026 veto (House Document 119-216).
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_185, 'trump', 'vetoed', false, TIMESTAMPTZ '2026-12-16T00:00:00Z', u,
       'Returned H.R. 185 (119th Congress), the Epstein Files Transparency Act II, '
       || 'to the House of Representatives without approval on 2026-12-16 (veto message '
       || 'printed as House Document 119-216). Shared authorship in the sense that '
       || 'Congress wrote and passed the bill; the decision to block it was the '
       || 'President''s alone.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_185 AND politician_id = 'trump' AND action_type = 'vetoed'
     LIMIT 1;

    -- 3. Overridden standing — both chambers passed H.R. 185 over the President's
    --    objections on December 17, 2026 (House Roll No. 379, 415-5; Senate Record No. 316, 98-1).
    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'overridden', TIMESTAMPTZ '2026-12-17T00:00:00Z',
             'The House of Representatives and the Senate, completing reconsideration under Article I, section 7, and enacting H.R. 185 over the President''s objections',
             'Congress.gov — H.R. 185 (119th Congress), All Actions (House Roll No. 379 and Senate Record No. 316)',
             'https://www.congress.gov/bill/119th-congress/house-bill/185/all-actions',
             'BOTH CHAMBERS ACTED ON DECEMBER 17, 2026. The House of Representatives first passed H.R. 185 over the President''s objections by 415 in favour and 5 against (Clerk of the House Roll No. 379), and the Senate completed reconsideration the same afternoon by 98 in favour and 1 against (Senate Record No. 316, two-thirds required, result: Veto Overridden), enacting the measure into law under Article I, section 7. The Archivist had not yet published a Public Law number on the day of enactment. This states what Congress did with the returned bill and says nothing about any challenge to the veto or to the measure.'
      WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
         WHERE position_id = pos AND status = 'overridden'
           AND effective_at = TIMESTAMPTZ '2026-12-17T00:00:00Z');
    END IF;
  END IF;
END $$;
