-- ────────────────────────────────────────────────────────────────────────────
-- Key batch 12 (Dec 2026): two new keys and their bill rows (data only)
-- ────────────────────────────────────────────────────────────────────────────
-- MERGE ORDER. This is migration 20270101001026. 001024 and 001025 belong to other work in progress and
-- 001027 is reserved. A migration that sorts before one already applied makes the Netlify preview fail,
-- so renumber this one if it merges out of order.
--
-- WHAT IT ADDS. The three keys below go into dd_issue_keys (the same ON CONFLICT DO NOTHING insert as
-- 20270101001020), and 8 vr_measure_issues rows:
--   balanced_budget_amendment, health_price_transparency.
-- Every measure is already on file, so a measure that has a roll call (H.J.Res. 139) now also reads on the new key, as in 20270101001012. No existing row,
-- primary flag, position or weight changes, and each bill keeps its rows on cut_spending, gov_balance
-- and healthcare_market. No scoring, threshold or ground-truth logic changes.
-- Every new row is not primary.
--
-- THE SOURCE. Direction is read off each bill's official text on GovInfo (read 2026-12-12); source_url
-- is that text.
--
-- Idempotent: a missing on-file measure raises a NOTICE and is skipped; an existing (measure_id, issue_key)
-- pair is not inserted twice.
-- pack-generation: derived — every inserted row moves mappingVersion() in netlify/lib/vr-pack.ts.

INSERT INTO "dd_issue_keys" ("issue_key") VALUES ('balanced_budget_amendment'), ('health_price_transparency')
ON CONFLICT ("issue_key") DO NOTHING;


-- H.J.Res. 10 · 119th · balanced_budget_amendment
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.J.Res. 10'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'balanced_budget_amendment: vr_measures H.J.Res. 10 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'balanced_budget_amendment') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'balanced_budget_amendment', 100, false, 'yea_supports',
       'Introduced text proposes an amendment to the Constitution: Sec. 1 bars total outlays from exceeding total receipts in a year unless three-fifths of each House votes by roll call for a specific excess; Sec. 2 limits raising the debt held by the public the same way; Sec. 4 needs a majority of the whole of each House for any bill raising revenue. A yea proposes a balanced budget amendment, so it is scored Supports.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hjres10ih/html/BILLS-119hjres10ih.htm');
  END IF;
END $$;

-- H.J.Res. 17 · 119th · balanced_budget_amendment
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.J.Res. 17'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'balanced_budget_amendment: vr_measures H.J.Res. 17 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'balanced_budget_amendment') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'balanced_budget_amendment', 100, false, 'yea_supports',
       'Introduced text proposes an amendment to the Constitution: Sec. 1 bars total outlays from exceeding total receipts in a year unless two-thirds of each House votes by roll call for a specific excess; Sec. 5 starts it in the fifth fiscal year after ratification. A yea proposes a balanced budget amendment, so it is scored Supports.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hjres17ih/html/BILLS-119hjres17ih.htm');
  END IF;
END $$;

-- H.J.Res. 139 · 119th · balanced_budget_amendment
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.J.Res. 139'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'balanced_budget_amendment: vr_measures H.J.Res. 139 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'balanced_budget_amendment') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'balanced_budget_amendment', 100, false, 'yea_supports',
       'Reported text proposes an amendment to the Constitution: Sec. 1 caps total expenditures for a year at the average annual receipts of the three prior years (adjusted for population and inflation); Sec. 2 lets Congress go over that limit only by a two-thirds roll call of each House; Sec. 4 needs two-thirds of each House to raise a tax. A yea proposes a balanced budget amendment, so it is scored Supports.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hjres139rh/html/BILLS-119hjres139rh.htm');
  END IF;
END $$;

-- S.J.Res. 97 · 119th · balanced_budget_amendment
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'senate' AND congress = 119 AND number = 'S.J.Res. 97'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'balanced_budget_amendment: vr_measures S.J.Res. 97 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'balanced_budget_amendment') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'balanced_budget_amendment', 100, false, 'yea_supports',
       'Introduced text proposes an amendment to the Constitution: Sec. 1 requires expenditures and receipts to be balanced (which may take more than 1 year) and Congress to reach balance within 10 years of ratification; Sec. 2 allows emergency overspending only if two-thirds of the House and Senate agree. A yea proposes a balanced budget amendment, so it is scored Supports.',
       'https://www.govinfo.gov/content/pkg/BILLS-119sjres97is/html/BILLS-119sjres97is.htm');
  END IF;
END $$;

-- H.R. 267 · 119th · health_price_transparency
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 267'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'health_price_transparency: vr_measures H.R. 267 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'health_price_transparency') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'health_price_transparency', 100, false, 'yea_supports',
       'Introduced text: Sec. 2 amends Sec. 2718(e) of the Public Health Service Act so each hospital must post its standard charges in plain language, free, in a machine-readable format, including the gross charge, payer-specific negotiated charges, the minimum and maximum negotiated charges and the discounted cash price. A yea requires prices to be published, so it is scored Supports.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr267ih/html/BILLS-119hr267ih.htm');
  END IF;
END $$;

-- H.R. 5582 · 119th · health_price_transparency
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 5582'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'health_price_transparency: vr_measures H.R. 5582 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'health_price_transparency') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'health_price_transparency', 100, false, 'yea_supports',
       'Introduced text: Sec. 2 tightens hospital price posting (monthly, free, consumer-friendly format); Secs. 3-5 add price transparency for clinical lab tests, imaging and ambulatory surgery centers; Sec. 6 strengthens health coverage price transparency; Secs. 10-11 require an explanation of benefits and itemized bills. A yea requires prices and bills to be disclosed, so it is scored Supports.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr5582ih/html/BILLS-119hr5582ih.htm');
  END IF;
END $$;

-- S. 2355 · 119th · health_price_transparency
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'senate' AND congress = 119 AND number = 'S. 2355'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'health_price_transparency: vr_measures S. 2355 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'health_price_transparency') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'health_price_transparency', 100, false, 'yea_supports',
       'Introduced text (same as H.R. 5582): Sec. 2 tightens hospital price posting; Secs. 3-5 add price transparency for clinical lab tests, imaging and ambulatory surgery centers; Sec. 6 strengthens health coverage price transparency; Secs. 10-11 require an explanation of benefits and itemized bills. A yea requires prices and bills to be disclosed, so it is scored Supports.',
       'https://www.govinfo.gov/content/pkg/BILLS-119s2355is/html/BILLS-119s2355is.htm');
  END IF;
END $$;

-- H.R. 9393 · 119th · health_price_transparency
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 9393'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'health_price_transparency: vr_measures H.R. 9393 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'health_price_transparency') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'health_price_transparency', 100, false, 'yea_supports',
       'Introduced text: Sec. 2 requires hospitals that bill Medicare to publish their standard charges for each item and service (beginning January 1, 2028); Secs. 3-5 add price transparency for clinical lab tests, imaging and ambulatory surgery centers; Sec. 6 adds health coverage price transparency. A yea requires prices to be published, so it is scored Supports.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr9393ih/html/BILLS-119hr9393ih.htm');
  END IF;
END $$;
