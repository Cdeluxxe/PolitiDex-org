-- Reinsert mappings with a Section citation. A later rationale UPDATE is not replayed into bill documents.
-- Directions are unchanged.
-- pack-generation: derived

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 132' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2025GS' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power';
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 80, true, 'yea_supports', 'Section 5. Sections 5 and 6 require large load contracts to allocate all large load incremental costs to the large load customer, so other customers do not pay them.', 'https://le.utah.gov/~2025/bills/static/SB0132.html');
  END IF;
END $$;

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 132' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2025GS' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth';
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_growth', 60, false, 'yea_supports', 'Section 2. The bill creates a separate process for utilities and private generators to serve large load customers, including closed private generation systems of at least 100 megawatts.', 'https://le.utah.gov/~2025/bills/static/SB0132.html');
  END IF;
END $$;

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 76' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water';
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 80, true, 'yea_supports', 'Section 2. Requires operators of new large data centers to report water withdrawals before construction and yearly, and the state to publish them.', 'https://le.utah.gov/~2026/bills/static/HB0076.html');
  END IF;
END $$;

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 76' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water';
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 70, false, 'yea_supports', 'Section 2. Requires each new data center using 75 acre-feet a year or more to notify its water provider of anticipated consumption before building.', 'https://le.utah.gov/~2026/bills/static/HB0076.html');
  END IF;
END $$;

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 507' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water';
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 60, false, 'yea_supports', 'Section 6. Bars use of property tax differential as a recruitment incentive for new or expanded commercial or industrial development that will consume more than 200,000 gallons of potable water per day.', 'https://le.utah.gov/~2026/bills/static/HB0507.html');
  END IF;
END $$;

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 507' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water';
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 60, false, 'yea_supports', 'Section 6. The same potable-water limit on recruitment incentives covers large water users, including large load data centers.', 'https://le.utah.gov/~2026/bills/static/HB0507.html');
  END IF;
END $$;

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 296' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake';
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', 80, true, 'yea_supports', 'Section 1. Permits a commitment of available water to uses on the Great Salt Lake to be included in a water conservation plan.', 'https://le.utah.gov/~2026/bills/static/HB0296.html');
  END IF;
END $$;

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 296' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water';
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 65, false, 'yea_supports', 'Section 1. Permits a commitment of available water to uses on the Great Salt Lake to be included in a water conservation plan.', 'https://le.utah.gov/~2026/bills/static/HB0296.html');
  END IF;
END $$;

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 410' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake';
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', 85, true, 'yea_supports', 'Section 6. Creates the Great Salt Lake Preservation Program and board, and directs the Great Salt Lake commissioner to facilitate leasing of water for the Great Salt Lake.', 'https://le.utah.gov/~2026/bills/static/HB0410.html');
  END IF;
END $$;

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 410' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water';
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 70, false, 'yea_supports', 'Section 5. Establishes a leasing process so water can be leased for the Great Salt Lake, and keeps program appropriations nonlapsing.', 'https://le.utah.gov/~2026/bills/static/HB0410.html');
  END IF;
END $$;

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 252' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water';
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 75, true, 'yea_supports', 'Section 1. Requires a state agency to reduce outdoor water use, audit and repair irrigation, and select low-water turf grass when replacing or installing lawn.', 'https://le.utah.gov/~2026/bills/static/SB0252.html');
  END IF;
END $$;

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 46' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water';
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 75, true, 'yea_supports', 'Section 1. Requires state agencies to reduce outdoor water use and requires new or reconstructed state facilities to use water wise landscaping.', 'https://le.utah.gov/~2026/bills/static/SB0046.html');
  END IF;
END $$;

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 348' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water';
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 70, true, 'yea_supports', 'Section 6. Provides for filing and approval of a dedicated water application for an instream flow or a use on sovereign lands.', 'https://le.utah.gov/~2026/bills/static/HB0348.html');
  END IF;
END $$;

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 1001' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2025S1' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake';
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', 75, true, 'yea_supports', 'Section 1. Modifies Division of Forestry, Fire, and State Lands responsibilities for managing Great Salt Lake berms.', 'https://le.utah.gov/~2025S1/bills/static/HB1001.html');
  END IF;
END $$;

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 1001' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2025S1' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water';
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 60, false, 'yea_supports', 'Section 1. Modifies management of Great Salt Lake berms, which separate parts of the lake and affect lake levels and salinity.', 'https://le.utah.gov/~2025S1/bills/static/HB1001.html');
  END IF;
END $$;

DO $$
DECLARE m_id integer; rat text;
BEGIN
  SELECT id INTO m_id FROM vr_measures WHERE number = 'H.B. 507' AND chamber = 'utah house' AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NOT NULL THEN
    SELECT rationale INTO rat FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'dev_district_finance' LIMIT 1;
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'dev_district_finance';
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'dev_district_finance', 90, true, 'yea_supports', 'Section 17. ' || COALESCE(rat, ''), 'https://le.utah.gov/~2026/bills/static/HB0507.html');
  END IF;
END $$;

DO $$
DECLARE m_id integer; rat text;
BEGIN
  SELECT id INTO m_id FROM vr_measures WHERE number = 'H.B. 507' AND chamber = 'utah house' AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NOT NULL THEN
    SELECT rationale INTO rat FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth' LIMIT 1;
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth';
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_growth', 75, false, 'yea_opposes', 'Section 4. ' || COALESCE(rat, ''), 'https://le.utah.gov/~2026/bills/static/HB0507.html');
  END IF;
END $$;

DO $$
DECLARE m_id integer; rat text;
BEGIN
  SELECT id INTO m_id FROM vr_measures WHERE number = 'H.B. 507' AND chamber = 'utah house' AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NOT NULL THEN
    SELECT rationale INTO rat FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power' LIMIT 1;
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power';
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 50, false, 'yea_supports', 'Section 36. ' || COALESCE(rat, ''), 'https://le.utah.gov/~2026/bills/static/HB0507.html');
  END IF;
END $$;

DO $$
DECLARE m_id integer; rat text;
BEGIN
  SELECT id INTO m_id FROM vr_measures WHERE number = 'H.B. 507' AND chamber = 'utah house' AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NOT NULL THEN
    SELECT rationale INTO rat FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_transparency' LIMIT 1;
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_transparency';
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', 55, false, 'yea_opposes', 'Section 41. ' || COALESCE(rat, ''), 'https://le.utah.gov/~2026/bills/static/HB0507.html');
  END IF;
END $$;

DO $$
DECLARE m_id integer; rat text;
BEGIN
  SELECT id INTO m_id FROM vr_measures WHERE number = 'H.B. 507' AND chamber = 'utah house' AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NOT NULL THEN
    SELECT rationale INTO rat FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'enviro_energy' LIMIT 1;
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'enviro_energy';
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'enviro_energy', 50, false, 'yea_supports', 'Section 78. ' || COALESCE(rat, ''), 'https://le.utah.gov/~2026/bills/static/HB0507.html');
  END IF;
END $$;

DO $$
DECLARE m_id integer; rat text;
BEGIN
  SELECT id INTO m_id FROM vr_measures WHERE number = 'H.B. 507' AND chamber = 'utah house' AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NOT NULL THEN
    SELECT rationale INTO rat FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lower_taxes' LIMIT 1;
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lower_taxes';
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lower_taxes', 50, false, 'yea_opposes', 'Section 4. ' || COALESCE(rat, ''), 'https://le.utah.gov/~2026/bills/static/HB0507.html');
  END IF;
END $$;
