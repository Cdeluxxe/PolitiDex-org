-- ────────────────────────────────────────────────────────────────────────────
-- Key sweep, batch 1 (Dec 2026): vote rows for four new keys on measures already on file
-- ────────────────────────────────────────────────────────────────────────────
-- WHAT IT ADDS. 15 rows on measures already in vr_measures, for three new keys
-- (dc_home_rule under dc_statehood, pesticide_rules under
-- public_health_vs_chemical_liability, farm_programs under rural_ag). It also adds all four new
-- keys (and food_drug_safety, which has a topic tag only) to dd_issue_keys, the same ON CONFLICT
-- DO NOTHING insert as 20261231000100_dd_issue_keys_remaining_vocabulary.
-- Same pattern as 20261223000000_vr_new_keys_mapping.sql (ISSUE_KEYS.md step 8). Mirrors
-- db/vr-issue-seed.json.
--
-- NO NEW MEASURES, ROLL CALLS OR POSITIONS. Every row is is_primary = false; no existing row, primary
-- flag, position or weight changes. A measure already on file that has a roll call now also reads on
-- the new key. That is the same thing the earlier new-key passes did.
--
-- THE SOURCE. Direction is read off each bill's official title, CRS summary or introduced text on
-- GovInfo (read 2026-12-08); source_url is that text. Weights copy a row the same measure already
-- carries for a comparable reading, and the rationale says which.
--
-- Idempotent: a missing measure raises a NOTICE and is skipped; an existing (measure_id, issue_key)
-- pair is not inserted twice.
-- pack-generation: derived — every inserted row moves mappingVersion() in netlify/lib/vr-pack.ts.

INSERT INTO "dd_issue_keys" ("issue_key") VALUES ('dc_home_rule'), ('pesticide_rules'), ('farm_programs'), ('food_drug_safety')
ON CONFLICT ("issue_key") DO NOTHING;

-- H.R. 192 · 118th · dc_home_rule
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 118 AND number = 'H.R. 192'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'dc_home_rule: vr_measures H.R. 192 (118th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'dc_home_rule') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'dc_home_rule', 60, false, 'yea_opposes',
       'Introduced text: an individual who is not a U.S. citizen may not vote in a D.C. election, ballot initiative or referendum. The official title as passed also repeals the D.C. Local Resident Voting Rights Amendment Act of 2022. Congress overrides a D.C. law, so a yea works against D.C. self-rule. Weight 60 copies the voting_access row on the same text.',
       'https://www.govinfo.gov/content/pkg/BILLS-118hr192ih/html/BILLS-118hr192ih.htm');
  END IF;
END $$;

-- H.R. 884 · 119th · dc_home_rule
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 884'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'dc_home_rule: vr_measures H.R. 884 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'dc_home_rule') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'dc_home_rule', 60, false, 'yea_opposes',
       'Official title: prohibits individuals who are not U.S. citizens from voting in D.C. elections and repeals the Local Resident Voting Rights Amendment Act of 2022. Congress overrides and repeals a D.C. law, so a yea works against D.C. self-rule. Weight 60 copies the voting_access row on the same text.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr884ih/html/BILLS-119hr884ih.htm');
  END IF;
END $$;

-- H.R. 2056 · 119th · dc_home_rule
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 2056'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'dc_home_rule: vr_measures H.R. 2056 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'dc_home_rule') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'dc_home_rule', 60, false, 'yea_opposes',
       'Introduced text: D.C. may not have a statute, policy or practice that restricts its officials from sharing immigration-status information or from honoring DHS detainer requests. Congress bars a type of D.C. law, so a yea works against D.C. self-rule. Weight 60 copies the deportations row on the same text.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr2056ih/html/BILLS-119hr2056ih.htm');
  END IF;
END $$;

-- H.R. 4922 · 119th · dc_home_rule
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 4922'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'dc_home_rule: vr_measures H.R. 4922 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'dc_home_rule') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'dc_home_rule', 90, false, 'yea_opposes',
       'Introduced text: amends the D.C. Code to cut the youth-offender age from 24 to 18 and bar sentences below a mandatory minimum, and (official title) amends the D.C. Home Rule Act to stop the D.C. Council from changing existing criminal sentences. Congress rewrites D.C. criminal law, so a yea works against D.C. self-rule. Weight 90 is the weight the measure''s existing row carries for the same text.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr4922ih/html/BILLS-119hr4922ih.htm');
  END IF;
END $$;

-- H.R. 5140 · 119th · dc_home_rule
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 5140'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'dc_home_rule: vr_measures H.R. 5140 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'dc_home_rule') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'dc_home_rule', 100, false, 'yea_opposes',
       'Introduced text: amends D.C. Official Code secs. 16-2301 and 16-2307 to lower to 14 the age at which a minor may be tried as an adult, for offenses in D.C. Congress rewrites D.C. criminal law, so a yea works against D.C. self-rule. Weight 100: the whole text rewrites D.C. law.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr5140ih/html/BILLS-119hr5140ih.htm');
  END IF;
END $$;

-- H.R. 5214 · 119th · dc_home_rule
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 5214'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'dc_home_rule: vr_measures H.R. 5214 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'dc_home_rule') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'dc_home_rule', 90, false, 'yea_opposes',
       'Official title: requires mandatory pretrial and post-conviction detention for crimes of violence and dangerous crimes, and mandatory cash bail for certain offenses, in the District of Columbia. Congress rewrites D.C. criminal procedure, so a yea works against D.C. self-rule. Weight 90 is the weight the measure''s existing row carries for the same text.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr5214ih/html/BILLS-119hr5214ih.htm');
  END IF;
END $$;

-- S. 440 · 119th · dc_home_rule
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'senate' AND congress = 119 AND number = 'S. 440'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'dc_home_rule: vr_measures S. 440 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'dc_home_rule') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'dc_home_rule', 100, false, 'yea_opposes',
       'Introduced text: the District of Columbia Home Rule Act (P.L. 93-198) is repealed one year after enactment. A yea works against D.C. self-rule. Weight 100 is the weight the measure''s dc_statehood row carries for the same text.',
       'https://www.govinfo.gov/content/pkg/BILLS-119s440is/html/BILLS-119s440is.htm');
  END IF;
END $$;

-- H.R. 1089 · 119th · dc_home_rule
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 1089'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'dc_home_rule: vr_measures H.R. 1089 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'dc_home_rule') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'dc_home_rule', 100, false, 'yea_opposes',
       'Introduced text: the District of Columbia Home Rule Act (P.L. 93-198) is repealed one year after enactment. A yea works against D.C. self-rule. Weight 100 is the weight the measure''s dc_statehood row carries for the same text.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr1089ih/html/BILLS-119hr1089ih.htm');
  END IF;
END $$;

-- H.R. 9528 · 119th · pesticide_rules
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 9528'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'pesticide_rules: vr_measures H.R. 9528 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pesticide_rules') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'pesticide_rules', 100, false, 'yea_supports',
       'Official title: protects state-law tort claims related to the labeling or packaging of pesticides, so makers stay answerable in court. A yea keeps that liability.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr9528ih/html/BILLS-119hr9528ih.htm');
  END IF;
END $$;

-- H.R. 9807 · 119th · pesticide_rules
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 9807'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'pesticide_rules: vr_measures H.R. 9807 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pesticide_rules') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'pesticide_rules', 100, false, 'yea_supports',
       'Official title: prevents preemption of state-law claims that are consistent with the misbranding standards of the federal pesticide law, so makers stay answerable in court. A yea keeps that liability.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr9807ih/html/BILLS-119hr9807ih.htm');
  END IF;
END $$;

-- H.R. 10144 · 119th · pesticide_rules
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 10144'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'pesticide_rules: vr_measures H.R. 10144 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pesticide_rules') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'pesticide_rules', 100, false, 'yea_supports',
       'Official title: protects certain state tort claims from federal preemption under the federal pesticide law, so makers stay answerable in court. A yea keeps that liability.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr10144ih/html/BILLS-119hr10144ih.htm');
  END IF;
END $$;

-- S. 2324 · 119th · pesticide_rules
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'senate' AND congress = 119 AND number = 'S. 2324'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'pesticide_rules: vr_measures S. 2324 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pesticide_rules') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'pesticide_rules', 100, false, 'yea_supports',
       'Official title: creates a private right of action for injuries caused by pesticides, so makers stay answerable in court. A yea keeps that liability.',
       'https://www.govinfo.gov/content/pkg/BILLS-119s2324is/html/BILLS-119s2324is.htm');
  END IF;
END $$;

-- H.Amdt. 196 · 119th · pesticide_rules
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.Amdt. 196'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'pesticide_rules: vr_measures H.Amdt. 196 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pesticide_rules') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'pesticide_rules', 100, false, 'yea_supports',
       'The amendment strikes secs. 10205, 10206 and 10207 of the farm bill (H.R. 7567, as reported). Sec. 10205 barred any State or court from holding a maker liable for pesticide warnings beyond the EPA label, and sec. 10206 barred local pesticide rules. A yea keeps state and local pesticide rules and claims in place.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr7567rh/xml/BILLS-119hr7567rh.xml');
  END IF;
END $$;

-- H.R. 7567 · 119th · farm_programs
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 7567'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'farm_programs: vr_measures H.R. 7567 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'farm_programs') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'farm_programs', 100, false, 'yea_supports',
       'CRS summary: the farm bill reauthorizes through FY2031 and modifies Department of Agriculture programs. The official title is "to provide for the reform and continuation of agricultural and other programs of the Department of Agriculture through fiscal year 2031." Its commodity, dairy and crop insurance titles renew the farm programs. A yea renews them.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/xml/BILLS-119hr7567eh.xml');
  END IF;
END $$;

-- H.R. 1 · 119th · farm_programs
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 1'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'farm_programs: vr_measures H.R. 1 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'farm_programs') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'farm_programs', 45, false, 'yea_supports',
       'CRS summary: sec. 10301 raises reference prices under the ARC and PLC programs for crop years 2025 through 2030; sec. 10313 extends Dairy Margin Coverage; secs. 10502 and 10504 raise crop insurance coverage and premium subsidies. A yea expands the farm programs. Weight 45 is the weight one title of a large measure carries.',
       'https://www.govinfo.gov/content/pkg/PLAW-119publ21/html/PLAW-119publ21.htm');
  END IF;
END $$;
