-- ────────────────────────────────────────────────────────────────────────────
-- H.R. 7757 (119th, KIDS Act): free_speech scored Opposes, Title I Sec. 103 (Dec 2026)
-- ────────────────────────────────────────────────────────────────────────────
-- MERGE ORDER. This is migration 20270101001009. It sorts after 001007 (batch 2, on main) and after
-- 001008 (H.R. 7148 russia_sanctions, #1557, still open). A migration that sorts before one already
-- applied makes the Netlify preview fail, so merge #1557 first.
--
-- Batch 2 close call (Dec 11, 2026; Colt left the close calls to the mapping review). Text read:
-- H.R. 7757 as passed by the House on June 29, 2026 (GovInfo BILLS-119hr7757eh, Roll 228, 267-117).
-- Sec. 103(a) makes a covered platform (Sec. 102(1): a public site where more than one-third of the
-- material is sexual material harmful to minors) use technology verification measures to identify minors
-- and prevent them from accessing that material. Sec. 103(b)(1)-(2) require the platform to verify the
-- age of a user and say a user's own statement that they are not a minor is not enough. "Sexual material
-- harmful to minors" (Sec. 102(4)) is judged as to minors, so it includes material adults may lawfully
-- see. Adults therefore have to pass an age check to reach lawful content. Scored Opposes on free_speech,
-- weight 20 under the big-bill rule.
--
-- WHAT IT ADDS (data only, adds rows): one vr_measure_provisions row and one vr_measure_issues row
-- (weight 20, not primary, yea_opposes). No vr_measures insert, no roll call, no position, no delete.
--
-- Idempotent: a missing measure raises a NOTICE and is skipped; an existing (measure_id, issue_key,
-- support_meaning) is not inserted twice; the provision is guarded by NOT EXISTS on its label.
-- pack-generation: derived — every inserted vr_measure_issues row moves mappingVersion() in
--   netlify/lib/vr-pack.ts.

-- H.R. 7757 · 119th · H.R. 7757 as passed by the House on June 29, 2026 (KIDS Act; GovInfo BILLS-119hr7757eh)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 7757' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'hr7757 free_speech: vr_measures H.R. 7757 (119th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Age checks on adult sites') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Age checks on adult sites', 'Title I, Sec. 103: Sec. 103(a) requires a covered platform (a public site where more than one-third of the material is sexual material harmful to minors) to use technology verification measures to identify minors and keep them from that material; Sec. 103(b) requires verifying the age of a user and says a user''s own statement is not enough.', 'free_speech', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7757eh/html/BILLS-119hr7757eh.htm', 110);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'free_speech' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'free_speech', 20, false, 'yea_opposes', 'Title I, Sec. 103. Sec. 103(a) requires a covered platform to use technology verification measures to identify minors and prevent them from accessing sexual material harmful to minors; Sec. 103(b)(1)-(2) require verifying the age of a user and say a user''s own statement that they are not a minor is not enough. The material is judged as to minors (Sec. 102(4)), so it includes material adults may lawfully see, and adults must pass an age check to reach it. A yea enacts that check, so a yea is scored Opposes. Batch 2 close call (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7757eh/html/BILLS-119hr7757eh.htm');
  END IF;
END $$;
