-- ─────────────────────────────────────────────────────────────────────────────
-- ✒️ Executive Enactment Record — wave 16: President Donald Trump's
--    November 19, 2025 signing of H.R. 4405 (119th Congress), the Epstein
--    Files Transparency Act, Public Law 119-38.
-- ─────────────────────────────────────────────────────────────────────────────
-- Rolls forward from seed waves 1 through 15. Changes NO schema and edits no
-- applied migration: it inserts into vr_measures (only if the measure is
-- missing), vr_measure_issues, vr_positions and vr_exec_action_status only,
-- every insert is guarded, and re-applying is a no-op.
--
-- Curated source of truth: db/exec-action-seed.json. scripts/test-exec-seed.mjs
-- reads waves 1 through 16 together and asserts that every citation, date and
-- issue key in that file appears in one of them.
--
-- WHY THIS WAVE EXISTS
-- The ledger carried the President's December 16, 2026 veto of H.R. 185
-- (Epstein Files Transparency Act II, wave 15) but not his earlier signing of
-- the original Act. H.R. 4405 passed the House 427-1 (Roll no. 289) on
-- 2025-11-18; the Senate passed it without amendment by unanimous consent on
-- 2025-11-19; it was presented to and signed by the President the same day and
-- became Public Law 119-38.
--
-- Sources (primary congressional hosts only):
--   · Bill & signing action: https://www.congress.gov/bill/119th-congress/house-bill/4405
--   · Public Law 119-38:     https://www.govinfo.gov/content/pkg/PLAW-119publ38/html/PLAW-119publ38.htm
--
-- Issue mappings are the two rows H.R. 4405 already carries
-- (epstein_files_transparency and gov_transparency), re-asserted only if missing.
-- ─────────────────────────────────────────────────────────────────────────────

DO $$
DECLARE
  m_4405 integer;
  pos    integer;
  u      text := 'https://www.congress.gov/bill/119th-congress/house-bill/4405';
  us     text := 'https://www.govinfo.gov/content/pkg/PLAW-119publ38/html/PLAW-119publ38.htm';
BEGIN
  -- 1. Locate H.R. 4405 (119th Congress) — already on file from the landmark enacted-law pass.
  SELECT id INTO m_4405
    FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119
     AND number = 'H.R. 4405'
   LIMIT 1;

  IF m_4405 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       introduced_at, status, source_url, source_label, external_ids)
    VALUES
      ('bill', 119, 'house', 'H.R. 4405',
       'To require the Attorney General to release all documents and records in possession of the Department of Justice relating to Jeffrey Epstein, and for other purposes.',
       'Epstein Files Transparency Act',
       'Public Law 119-38, approved 2025-11-19. Requires the Attorney General to make publicly available, in a searchable and downloadable format, all unclassified Department of Justice records relating to Jeffrey Epstein.',
       TIMESTAMPTZ '2025-07-15T00:00:00Z', 'enacted',
       u, 'Congress.gov',
       '{"billType":"hr","billNumber":"4405","congress":"119","publicLaw":"119-38"}'::jsonb)
    RETURNING id INTO m_4405;
  END IF;

  IF m_4405 IS NOT NULL THEN
    -- 2. The two issue mappings H.R. 4405 already carries, added only if missing.
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_4405 AND issue_key = 'epstein_files_transparency') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, support_meaning, rationale, source_url)
      VALUES
        (m_4405, 'epstein_files_transparency', 'yea_supports',
         'Public Law 119-38. The enrolled text, Sec. 2(a): "Not later than 30 days after the date of enactment of this Act, the Attorney General shall ... make publicly available in a searchable and downloadable format all unclassified records" relating to the Epstein investigation. This is the law the key''s chip refers to, so a yea supports full release on the law''s deadline.',
         us);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_4405 AND issue_key = 'gov_transparency') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, support_meaning, rationale, source_url)
      VALUES
        (m_4405, 'gov_transparency', 'yea_supports',
         'Requires the Department of Justice to publish, in a searchable and downloadable format, all unclassified records relating to the investigation and prosecution of Jeffrey Epstein, and to report to Congress on the categories released and withheld, a summary of redactions, and a list of the government officials and politically exposed individuals named. A yea compels disclosure the executive branch had withheld.',
         u);
    END IF;

    -- 3. THE ACT. President Trump signed H.R. 4405 into law on 2025-11-19.
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_4405, 'trump', 'signed', true, TIMESTAMPTZ '2025-11-19T00:00:00Z', u,
       'Signed H.R. 4405 (119th Congress), the Epstein Files Transparency Act, into law '
       || 'as Public Law 119-38 on 2025-11-19. Shared authorship: Congress wrote and '
       || 'passed the bill and the signature enacted it, so the per-issue directions '
       || 'carry the claim, not the signature alone.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_4405 AND politician_id = 'trump' AND action_type = 'signed'
     LIMIT 1;

    -- 4. Standing: in force as published.
    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-11-19T00:00:00Z',
             'Passed by Congress and signed by the President',
             'GovInfo — Public Law 119-38, enrolled text as published by GPO',
             us,
             'Enacted and published as Public Law 119-38, approved November 19, 2025. '
             || 'Nothing on file repeals it. This states that the law exists and stands '
             || 'as published; it is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-11-19T00:00:00Z');
    END IF;
  END IF;
END $$;
