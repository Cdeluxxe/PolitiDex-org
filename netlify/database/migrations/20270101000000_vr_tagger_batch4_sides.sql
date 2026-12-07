-- ────────────────────────────────────────────────────────────────────────────
-- Tagger audit batch 4 — curated Supports / Opposes readings (data only)
-- ────────────────────────────────────────────────────────────────────────────
-- WHAT IT ADDS. One new vr_measure_issues row (weight 45, not primary) on each of
-- 28 measures already on file from the empty-topics batches and batch 3. Every
-- one of these measures is an introduced 119th bill with NO roll call, no
-- vr_positions and no sponsorship rows, so no member score moves. The rows put
-- the bills on the topic pages of a second key, with a direction.
--
-- THE SOURCE. Every direction is read from the bill's official title or CRS
-- summary in its GovInfo BILLSTATUS record, read 2026-12-06; source_url is the
-- GovInfo introduced text. Each key's chip in alignment-tool.js and scope line in
-- issue-scope.js was read before the direction was set.
--
-- RUNBOOK. The Iran war-powers resolutions (S.J.Res. 59, 104, 163, 184, 185,
-- H.Con.Res. 89) were considered for iran_hostilities and left out: they have
-- ingested roll calls, and five more non-primary rows on one Senate key would
-- cross the primary wall (db/vr-ingest-runbook.md rule 30). justice_reform on
-- the DC crime bills stays refused (declinedKeys, vr-federal-mapping-seed-f7),
-- and 119 H.R. 1 takes no new key ("deliberately none").
--
-- Idempotent: a missing measure raises a NOTICE and is skipped; each mapping is
-- guarded by NOT EXISTS.
--
-- pack-generation: derived — every row that lands moves mappingVersion() in
--   netlify/lib/vr-pack.ts, so member packs built on the old mapping retire.

-- H.R. 1301 · 119th — wealth_inequality_tax_fairness (Opposes)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1301'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures H.R. 1301 (119th) not on file; wealth_inequality_tax_fairness skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'wealth_inequality_tax_fairness') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'wealth_inequality_tax_fairness', 45, false, 'yea_opposes',
       'Official title: repeals the estate and generation-skipping transfer taxes; this key asks the wealthiest to pay a larger share.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr1301ih/html/BILLS-119hr1301ih.htm');
  END IF;
END $$;

-- S. 587 · 119th — wealth_inequality_tax_fairness (Opposes)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 587'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures S. 587 (119th) not on file; wealth_inequality_tax_fairness skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'wealth_inequality_tax_fairness') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'wealth_inequality_tax_fairness', 45, false, 'yea_opposes',
       'Official title: repeals the estate and generation-skipping transfer taxes; this key asks the wealthiest to pay a larger share.',
       'https://www.govinfo.gov/content/pkg/BILLS-119s587is/html/BILLS-119s587is.htm');
  END IF;
END $$;

-- H.R. 5427 · 119th — lower_taxes (Opposes)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 5427'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures H.R. 5427 (119th) not on file; lower_taxes skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lower_taxes') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'lower_taxes', 45, false, 'yea_opposes',
       'Official title: ends tax-deferral loopholes and changes over 30 tax provisions so billionaires pay more income tax; this key cuts income taxes.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr5427ih/html/BILLS-119hr5427ih.htm');
  END IF;
END $$;

-- S. 2845 · 119th — lower_taxes (Opposes)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 2845'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures S. 2845 (119th) not on file; lower_taxes skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lower_taxes') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'lower_taxes', 45, false, 'yea_opposes',
       'Official title: ends tax-deferral loopholes and changes over 30 tax provisions so billionaires pay more income tax; this key cuts income taxes.',
       'https://www.govinfo.gov/content/pkg/BILLS-119s2845is/html/BILLS-119s2845is.htm');
  END IF;
END $$;

-- H.R. 5298 · 119th — lower_taxes (Opposes)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 5298'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures H.R. 5298 (119th) not on file; lower_taxes skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lower_taxes') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'lower_taxes', 45, false, 'yea_opposes',
       'Official title: raises the corporate tax rate on companies whose top pay is more than 50 times median worker pay.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr5298ih/html/BILLS-119hr5298ih.htm');
  END IF;
END $$;

-- S. 2818 · 119th — lower_taxes (Opposes)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 2818'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures S. 2818 (119th) not on file; lower_taxes skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lower_taxes') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'lower_taxes', 45, false, 'yea_opposes',
       'Official title: raises the corporate tax rate on companies whose top pay is more than 50 times median worker pay.',
       'https://www.govinfo.gov/content/pkg/BILLS-119s2818is/html/BILLS-119s2818is.htm');
  END IF;
END $$;

-- H.R. 6937 · 119th — immig_legal (Opposes)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 6937'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures H.R. 6937 (119th) not on file; immig_legal skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'immig_legal') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'immig_legal', 45, false, 'yea_opposes',
       'Official title: eliminates the H-1B program, a main U.S. employment visa.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr6937ih/html/BILLS-119hr6937ih.htm');
  END IF;
END $$;

-- H.R. 8443 · 119th — immig_legal (Opposes)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 8443'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures H.R. 8443 (119th) not on file; immig_legal skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'immig_legal') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'immig_legal', 45, false, 'yea_opposes',
       'Official title: pauses issuing H-1B employment visas until new limits on them are in place.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr8443ih/html/BILLS-119hr8443ih.htm');
  END IF;
END $$;

-- S. 5097 · 119th — immig_legal (Opposes)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5097'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures S. 5097 (119th) not on file; immig_legal skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'immig_legal') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'immig_legal', 45, false, 'yea_opposes',
       'Official title: pauses issuing H-1B employment visas until new limits on them are in place.',
       'https://www.govinfo.gov/content/pkg/BILLS-119s5097is/html/BILLS-119s5097is.htm');
  END IF;
END $$;

-- H.R. 9421 · 119th — pro_choice (Opposes)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9421'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures H.R. 9421 (119th) not on file; pro_choice skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pro_choice') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'pro_choice', 45, false, 'yea_opposes',
       'Official title: bars prescribing mifepristone without an in-person visit and a medical license in the patient''s state.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr9421ih/html/BILLS-119hr9421ih.htm');
  END IF;
END $$;

-- H.R. 7902 · 119th — pro_choice (Opposes)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 7902'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures H.R. 7902 (119th) not on file; pro_choice skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pro_choice') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'pro_choice', 45, false, 'yea_opposes',
       'Official title: treats the approval of mifepristone for ending a pregnancy as withdrawn.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr7902ih/html/BILLS-119hr7902ih.htm');
  END IF;
END $$;

-- S. 4066 · 119th — pro_choice (Opposes)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 4066'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures S. 4066 (119th) not on file; pro_choice skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pro_choice') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'pro_choice', 45, false, 'yea_opposes',
       'Official title: treats the approval of mifepristone for ending a pregnancy as withdrawn.',
       'https://www.govinfo.gov/content/pkg/BILLS-119s4066is/html/BILLS-119s4066is.htm');
  END IF;
END $$;

-- H.R. 1059 · 119th — medicaid (Opposes)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1059'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures H.R. 1059 (119th) not on file; medicaid skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'medicaid') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'medicaid', 45, false, 'yea_opposes',
       'CRS summary: adults 18 to 65 must work or volunteer 20 hours a week to qualify for Medicaid; this key keeps or widens eligibility.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr1059ih/html/BILLS-119hr1059ih.htm');
  END IF;
END $$;

-- S. 447 · 119th — medicaid (Opposes)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 447'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures S. 447 (119th) not on file; medicaid skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'medicaid') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'medicaid', 45, false, 'yea_opposes',
       'CRS summary: adults 18 to 65 must work or volunteer 20 hours a week to qualify for Medicaid; this key keeps or widens eligibility.',
       'https://www.govinfo.gov/content/pkg/BILLS-119s447is/html/BILLS-119s447is.htm');
  END IF;
END $$;

-- H.R. 1279 · 119th — medicaid (Opposes)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1279'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures H.R. 1279 (119th) not on file; medicaid skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'medicaid') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'medicaid', 45, false, 'yea_opposes',
       'CRS summary: adults 18 to 65 must log 80 hours a month of work or service, and states may disenroll those who do not.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr1279ih/html/BILLS-119hr1279ih.htm');
  END IF;
END $$;

-- H.R. 1528 · 119th — snap_benefits (Opposes)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1528'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures H.R. 1528 (119th) not on file; snap_benefits skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'snap_benefits') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'snap_benefits', 45, false, 'yea_opposes',
       'CRS summary: applies SNAP work requirements to adults up to age 65 instead of 55; this key protects who is eligible.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr1528ih/html/BILLS-119hr1528ih.htm');
  END IF;
END $$;

-- H.R. 3565 · 119th — israel_support (Opposes)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3565'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures H.R. 3565 (119th) not on file; israel_support skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'israel_support') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'israel_support', 45, false, 'yea_opposes',
       'CRS summary: bars selling or transferring certain bombs, guidance kits and artillery shells to Israel except under set conditions.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr3565ih/html/BILLS-119hr3565ih.htm');
  END IF;
END $$;

-- H.R. 1589 · 119th — daca_dreamers (Supports)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1589'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures H.R. 1589 (119th) not on file; daca_dreamers skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'daca_dreamers') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'daca_dreamers', 45, false, 'yea_supports',
       'CRS summary: gives 10-year conditional permanent resident status to people who came to the U.S. as minors.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr1589ih/html/BILLS-119hr1589ih.htm');
  END IF;
END $$;

-- H.R. 7522 · 119th — snap_benefits (Supports)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 7522'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures H.R. 7522 (119th) not on file; snap_benefits skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'snap_benefits') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'snap_benefits', 45, false, 'yea_supports',
       'CRS summary: repeals the SNAP work rule that limits some adults to 3 months of benefits in 36 months.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr7522ih/html/BILLS-119hr7522ih.htm');
  END IF;
END $$;

-- H.R. 11194 · 119th — medicaid (Supports)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 11194'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures H.R. 11194 (119th) not on file; medicaid skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'medicaid') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'medicaid', 45, false, 'yea_supports',
       'Official title: eliminates the Medicaid community engagement (work) requirement.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr11194ih/html/BILLS-119hr11194ih.htm');
  END IF;
END $$;

-- H.R. 8940 · 119th — justice_reform (Supports)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 8940'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures H.R. 8940 (119th) not on file; justice_reform skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'justice_reform') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'justice_reform', 45, false, 'yea_supports',
       'Official title: prohibits the death penalty for any violation of federal law.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr8940ih/html/BILLS-119hr8940ih.htm');
  END IF;
END $$;

-- S. 4608 · 119th — justice_reform (Supports)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 4608'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures S. 4608 (119th) not on file; justice_reform skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'justice_reform') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'justice_reform', 45, false, 'yea_supports',
       'Official title: prohibits the death penalty for any violation of federal law.',
       'https://www.govinfo.gov/content/pkg/BILLS-119s4608is/html/BILLS-119s4608is.htm');
  END IF;
END $$;

-- H.R. 378 · 119th — tough_on_crime (Supports)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 378'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures H.R. 378 (119th) not on file; tough_on_crime skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tough_on_crime') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'tough_on_crime', 45, false, 'yea_supports',
       'CRS summary: makes killing or targeting a police officer, firefighter or first responder a death-penalty aggravating factor.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr378ih/html/BILLS-119hr378ih.htm');
  END IF;
END $$;

-- H.R. 3764 · 119th — immig_fentanyl (Supports)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3764'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures H.R. 3764 (119th) not on file; immig_fentanyl skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'immig_fentanyl') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'immig_fentanyl', 45, false, 'yea_supports',
       'Official title: sets punishment for knowingly distributing fentanyl when death results.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr3764ih/html/BILLS-119hr3764ih.htm');
  END IF;
END $$;

-- H.R. 1229 · 119th — israel_support (Supports)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1229'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures H.R. 1229 (119th) not on file; israel_support skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'israel_support') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'israel_support', 45, false, 'yea_supports',
       'CRS summary: requires new U.S.-Israel defense cooperation programs, including on countering drones.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr1229ih/html/BILLS-119hr1229ih.htm');
  END IF;
END $$;

-- S. 554 · 119th — israel_support (Supports)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 554'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures S. 554 (119th) not on file; israel_support skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'israel_support') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'israel_support', 45, false, 'yea_supports',
       'CRS summary: requires new U.S.-Israel defense cooperation programs, including on countering drones.',
       'https://www.govinfo.gov/content/pkg/BILLS-119s554is/html/BILLS-119s554is.htm');
  END IF;
END $$;

-- H.R. 8707 · 119th — restraint (Supports)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 8707'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures H.R. 8707 (119th) not on file; restraint skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'restraint') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'restraint', 45, false, 'yea_supports',
       'Official title: bars federal funds for using military force in or against Iran.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr8707ih/html/BILLS-119hr8707ih.htm');
  END IF;
END $$;

-- S. 2087 · 119th — restraint (Supports)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 2087'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 4: vr_measures S. 2087 (119th) not on file; restraint skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'restraint') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'restraint', 45, false, 'yea_supports',
       'Official title: bars federal funds for using military force against Iran.',
       'https://www.govinfo.gov/content/pkg/BILLS-119s2087is/html/BILLS-119s2087is.htm');
  END IF;
END $$;
