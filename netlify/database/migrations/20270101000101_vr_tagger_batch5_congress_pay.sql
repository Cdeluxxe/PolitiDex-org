-- ────────────────────────────────────────────────────────────────────────────
-- Tagger audit batch 5 — S.Res. 526 moves to congress_pay; S. 45 gets congress_pay
-- ────────────────────────────────────────────────────────────────────────────
-- 20270101000100_vr_tagger_batch5_sides.sql put S.Res. 526 (withholds senators'
-- pay during a government shutdown) on government_shutdowns. That key asks for a
-- law that keeps the government funded automatically; S.Res. 526 does not do
-- that, it docks pay. Colt chose to give the resolution its own topic. The topic
-- already exists: congress_pay ("Congressional Pay", added with the batch 2 keys),
-- whose scope names "No Budget, No Pay" bills and whose polarity is 'support' =
-- freeze, limit or dock pay. H.R. 5891 (Withhold Member Pay During Shutdowns
-- Act), H.R. 1973, S. 88 and S. 86 are already on it. So no new key is needed.
--
-- WHAT IT DOES (data only, three guarded steps):
--   1. S.Res. 526: delete the government_shutdowns row that batch 5 wrote (matched
--      on the exact batch-5 rationale, weight, primary flag and direction).
--   2. S.Res. 526: add congress_pay, weight 100, primary, yea_supports.
--   3. S. 45 (Balanced Budget Accountability Act, batch 3): add congress_pay as a
--      weight-45 secondary yea_supports. Its CRS summary withholds Members' pay in
--      a chamber that has not adopted a balanced budget. Its cut_spending and
--      gov_balance rows stay as they are.
-- No vr_positions, roll call or vote is written; neither measure has a roll call
-- on file (S.Res. 526's only roll is cloture, 99-0, left out by runbook rule 8, and
-- it was agreed to by voice vote), so no member score moves. The earlier migration
-- is not edited (a database that already ran it keeps its history).
--
-- Idempotent: each statement matches the exact row it means to change, and each
-- insert is guarded by NOT EXISTS.
--
-- pack-generation: derived — every row that lands moves mappingVersion() in
--   netlify/lib/vr-pack.ts, so member packs built on the old mapping retire.

-- S.Res. 526 · 119th — retract government_shutdowns, add congress_pay
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'resolution' AND chamber = 'senate' AND congress = 119 AND number = 'S.Res. 526'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 5 move: vr_measures S.Res. 526 (119th) not on file; skipped';
  ELSE
    DELETE FROM vr_measure_issues
     WHERE measure_id = m_id AND issue_key = 'government_shutdowns'
       AND weight = 100 AND is_primary = true AND support_meaning = 'yea_supports'
       AND rationale = 'CRS summary: withholds senators'' pay during any government shutdown and pays it once the shutdown ends. Read as pressure to avoid shutdowns. Final adoption was a voice vote, so no member vote is recorded.';
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'congress_pay') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_id, 'congress_pay', 100, true, 'yea_supports',
         'CRS summary: withholds senators'' pay during any government shutdown and pays it once the shutdown ends; this key is about docking Members'' pay. Final adoption was a voice vote, so no member vote is recorded.',
         'https://www.govinfo.gov/content/pkg/BILLS-119sres526ats/html/BILLS-119sres526ats.htm');
    END IF;
  END IF;
END $$;

-- S. 45 · 119th — add congress_pay (secondary)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 45'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 5 move: vr_measures S. 45 (119th) not on file; congress_pay skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'congress_pay') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'congress_pay', 45, false, 'yea_supports',
       'CRS summary: withholds Members of Congress''s salaries in a chamber unless the Office of Management and Budget certifies it adopted a balanced budget.',
       'https://www.govinfo.gov/content/pkg/BILLS-119s45is/html/BILLS-119s45is.htm');
  END IF;
END $$;
