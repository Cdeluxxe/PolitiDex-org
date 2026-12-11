-- ────────────────────────────────────────────────────────────────────────────
-- H.R. 7148 (119th, enacted): russia_sanctions scored Supports, Div. F Sec. 7047(a) (Dec 2026)
-- ────────────────────────────────────────────────────────────────────────────
-- MERGE ORDER. This is migration 20270101001008. It sorts after 001006 (batch 1B, on main). Batch 2
-- (#1556) uses 001007, so this one is 001008. If batch 2 merges after this one, Netlify DB would reject
-- 001007 as out of order, so merge batch 2 first, or renumber this one after it.
--
-- Owner ruling (Dec 10, 2026, the follow-up to batch 1B): cutting Russia off from U.S. money counts as
-- backing pressure on Russia. H.R. 7148 Sec. 7047(a) bars funds for assistance for the central Government
-- of the Russian Federation, so it is scored Supports on russia_sanctions. Cited: Sec. 7047(a) only
-- (H.R. 7148 has no Sec. 7048(j) multilateral procurement bar). Source: GovInfo BILLS-119hr7148enr.
--
-- WHAT IT ADDS (data only, adds rows): one vr_measure_provisions row and one vr_measure_issues row
-- (weight 20, not primary, yea_supports), same format as the H.R. 8595 russia_sanctions row in 001006.
-- No vr_measures insert, no roll call, no position, no delete.
--
-- Idempotent: a missing measure raises a NOTICE and is skipped; an existing (measure_id, issue_key,
-- support_meaning) is not inserted twice; the provision is guarded by NOT EXISTS on its label.
-- pack-generation: derived — every inserted vr_measure_issues row moves mappingVersion() in
--   netlify/lib/vr-pack.ts.

-- H.R. 7148 · 119th · H.R. 7148 as enacted (Consolidated Appropriations Act, 2026; GovInfo BILLS-119hr7148enr)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 7148' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'hr7148 russia_sanctions: vr_measures H.R. 7148 (119th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'No aid to Russia''s central government') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'No aid to Russia''s central government', 'Div. F, Sec. 7047(a): Sec. 7047(a) bars funds for assistance for the central Government of the Russian Federation.', 'russia_sanctions', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm', 330);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'russia_sanctions' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'russia_sanctions', 20, false, 'yea_supports', 'Div. F, Sec. 7047(a). Sec. 7047(a) bars funds for assistance for the central Government of the Russian Federation. The section does not create or lift a formal sanction; owner ruling (Dec 10, 2026): cutting Russia off from U.S. money counts as backing pressure on Russia, so a yea is scored Supports. This is the enacted text. Follow-up to batch 1B (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm');
  END IF;
END $$;
