-- ---------------------------------------------------------------------------
-- S. 5653 (119th) — BAAJA: the text became law on Dec 3, 2026 through H.R. 2347
-- ---------------------------------------------------------------------------
-- Roll-forward for 20261214000000_vr_seed_baaja_s5653.sql (applied, so not edited).
--
-- WHAT HAPPENED (Congress.gov all-actions and govinfo BILLSTATUS, read 2026-12-08)
--   H.R. 2347 was the floor vehicle for the BAAJA text (S.Amdt. 6883).
--   2026-11-19  The Senate passed H.R. 2347 with that amendment, 62-33 (record vote 270).
--   2026-12-01  The House agreed to the Senate amendment, 249-176 (roll 332).
--   2026-12-03  Presented to the President, signed, and became Public Law 119-155.
-- S. 5653 itself was never passed by either chamber. Its last action is still
-- 2026-09-30, "Read twice and referred to the Committee on Energy and Natural
-- Resources."
--
-- WHAT THIS DOES
-- Adds the five official actions that happened after the seed migration to the
-- timeline of the S. 5653 measure row. They are filed exactly the way the seed
-- files every other step on the vehicle: stage 'other' (never a stage that would
-- say S. 5653 itself moved) and a text that names H.R. 2347 as the floor vehicle.
-- The same rows are in the ledger db/bill-standard/119-s-5653.json, which the
-- bill page is built from; scripts/test-baaja-bill-file.mjs holds the two together.
--
-- WHAT THIS DOES NOT DO
-- It does not change vr_measures.status: S. 5653 is still pending, and marking it
-- enacted would say a bill that never passed became law. It adds no roll call and
-- no member vote, so no member's record, score or position moves. The two final
-- tallies (62-33 and 249-176) are in the timeline text only.
--
-- Idempotent: a row is added only if the measure has no action with the same date
-- and text. If the S. 5653 row is missing nothing is written.
-- ---------------------------------------------------------------------------

DO $$
DECLARE
  m_s5653 integer;
BEGIN
  SELECT id INTO m_s5653 FROM vr_measures
   WHERE congress = 119 AND chamber = 'senate' AND number = 'S. 5653' LIMIT 1;
  IF m_s5653 IS NULL THEN
    RAISE NOTICE 'BAAJA enacted-via-H.R. 2347: no S. 5653 measure row; nothing written.';
    RETURN;
  END IF;

  INSERT INTO vr_measure_actions (measure_id, stage, chamber, action_date, text, source_url, source_label, sort_order)
  SELECT m_s5653, 'other', v.chamber, v.action_date, 'H.R. 2347 (floor vehicle) — ' || v.txt,
         'https://www.congress.gov/bill/119th-congress/house-bill/2347/all-actions', 'Congress.gov',
         (SELECT COALESCE(MAX(sort_order), 0) FROM vr_measure_actions WHERE measure_id = m_s5653) + v.ord + 1
    FROM (VALUES
    (TIMESTAMPTZ '2026-11-19T00:00:00Z', 'senate', 'Passed/agreed to in Senate: Passed Senate with an amendment by Yea-Nay Vote. 62 - 33. Record Vote Number: 270.', 0),
    (TIMESTAMPTZ '2026-12-01T00:00:00Z', 'house', 'Resolving differences -- House actions: On motion that the House agree to the Senate amendment Agreed to by the Yeas and Nays: 249 - 176 (Roll no. 332). (text: CR H6379)', 1),
    (TIMESTAMPTZ '2026-12-03T00:00:00Z', NULL, 'Presented to President.', 2),
    (TIMESTAMPTZ '2026-12-03T00:00:00Z', NULL, 'Signed by President.', 3),
    (TIMESTAMPTZ '2026-12-03T00:00:00Z', NULL, 'Became Public Law No: 119-155.', 4)
    ) AS v(action_date, chamber, txt, ord)
   WHERE NOT EXISTS (
     SELECT 1 FROM vr_measure_actions a
      WHERE a.measure_id = m_s5653 AND a.action_date = v.action_date
        AND a.text = 'H.R. 2347 (floor vehicle) — ' || v.txt);
END $$;
