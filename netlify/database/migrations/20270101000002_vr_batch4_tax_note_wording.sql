-- ────────────────────────────────────────────────────────────────────────────
-- Tagger audit batch 4 — reword the lower_taxes notes on four tax bills
-- ────────────────────────────────────────────────────────────────────────────
-- 20270101000000_vr_tagger_batch4_sides.sql added Opposes rows on
-- 119 H.R. 5427 and S. 2845 (Billionaires Income Tax Act) and 119 H.R. 5298
-- and S. 2818 (Tax Excessive CEO Pay Act). Colt approved keeping all four.
-- The notes are rewritten here so they say these bills raise taxes, the
-- opposite of a cut, instead of ending with "this key cuts income taxes"
-- (or, on the CEO-pay bills, stopping after the official title). The
-- earlier migration is not edited (a database that already ran it keeps
-- its history). No scoring column (weight, is_primary, support_meaning) is
-- touched. No positions, roll calls or votes are written.
--
-- Guarded and idempotent (runbook rule 32): each UPDATE matches the measure,
-- the key, weight, primary flag, direction AND the exact batch-4 rationale,
-- so it can only rewrite the row batch 4 wrote, and a re-run (or a database
-- that never got the row) updates nothing.
--
-- pack-generation: derived — rationale is part of mappingVersion() in
--   netlify/lib/vr-pack.ts, so member packs built on the old wording retire.

-- H.R. 5427 · 119th — reword lower_taxes note
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 5427'
   LIMIT 1;
  IF m_id IS NOT NULL THEN
    UPDATE vr_measure_issues
       SET rationale = 'Official title: ends tax-deferral loopholes and changes over 30 tax provisions so billionaires pay more income tax. These bills raise taxes, the opposite of a cut.'
     WHERE measure_id = m_id AND issue_key = 'lower_taxes'
       AND weight = 45 AND is_primary = false AND support_meaning = 'yea_opposes'
       AND rationale = 'Official title: ends tax-deferral loopholes and changes over 30 tax provisions so billionaires pay more income tax; this key cuts income taxes.';
  END IF;
END $$;

-- S. 2845 · 119th — reword lower_taxes note
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 2845'
   LIMIT 1;
  IF m_id IS NOT NULL THEN
    UPDATE vr_measure_issues
       SET rationale = 'Official title: ends tax-deferral loopholes and changes over 30 tax provisions so billionaires pay more income tax. These bills raise taxes, the opposite of a cut.'
     WHERE measure_id = m_id AND issue_key = 'lower_taxes'
       AND weight = 45 AND is_primary = false AND support_meaning = 'yea_opposes'
       AND rationale = 'Official title: ends tax-deferral loopholes and changes over 30 tax provisions so billionaires pay more income tax; this key cuts income taxes.';
  END IF;
END $$;

-- H.R. 5298 · 119th — reword lower_taxes note
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 5298'
   LIMIT 1;
  IF m_id IS NOT NULL THEN
    UPDATE vr_measure_issues
       SET rationale = 'Official title: raises the corporate tax rate on companies whose top pay is more than 50 times median worker pay. These bills raise taxes, the opposite of a cut.'
     WHERE measure_id = m_id AND issue_key = 'lower_taxes'
       AND weight = 45 AND is_primary = false AND support_meaning = 'yea_opposes'
       AND rationale = 'Official title: raises the corporate tax rate on companies whose top pay is more than 50 times median worker pay.';
  END IF;
END $$;

-- S. 2818 · 119th — reword lower_taxes note
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 2818'
   LIMIT 1;
  IF m_id IS NOT NULL THEN
    UPDATE vr_measure_issues
       SET rationale = 'Official title: raises the corporate tax rate on companies whose top pay is more than 50 times median worker pay. These bills raise taxes, the opposite of a cut.'
     WHERE measure_id = m_id AND issue_key = 'lower_taxes'
       AND weight = 45 AND is_primary = false AND support_meaning = 'yea_opposes'
       AND rationale = 'Official title: raises the corporate tax rate on companies whose top pay is more than 50 times median worker pay.';
  END IF;
END $$;
