-- ────────────────────────────────────────────────────────────────────────────
-- H.R. 11270 (119th Congress), Farm, Food, and National Security Act of 2026:
-- signed into law December 23, 2026, plus four more canonical issue mappings.
--
-- The White House reports that the President signed H.R. 11270 into law on
-- Wednesday, December 23, 2026:
--   https://www.whitehouse.gov/briefings-statements/2026/12/congressional-bill-h-r-11270-signed-into-law/
-- No public law number is recorded here because none had been published when
-- this migration was written. The bill-page timeline gets the matching
-- "Signed by President." step in db/bill-record.json.
--
-- Issue audit of the enrolled text (BILLS-119hr11270enr) against the five keys
-- H.R. 7567 carries that H.R. 11270 did not:
--   family_support       ADD  Title IV renews SNAP and the other nutrition programs (same basis as H.R. 7567).
--   enviro_balance       ADD  Title II continues the working-lands conservation programs (same basis as H.R. 7567).
--   gov_regulation       ADD  Sec. 10201 takes plant biostimulants out of FIFRA pesticide regulation; Sec. 11016 cuts crop insurance paperwork.
--   states_federal_power ADD  Sec. 12627(d) adds the federal "natural cheese" labeling rule to FD&C Act national uniformity (state preemption).
--   air_quality          NOT added: H.R. 7567 Sec. 12422 (farm equipment exempt from Clean Air Act engine standards) is not in the enrolled text,
--                        and the only "air quality" mentions are items inside two studies (Secs. 8424 and 9015).
--
-- Idempotent: every insert is guarded by NOT EXISTS; the status update only moves a measure that is not already enacted.
-- MERGE ORDER. Migration 20270101001061. Sorts after 20270101001060_seed_exec_actions_wave16_hr4405_signing.sql.
-- ────────────────────────────────────────────────────────────────────────────

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE congress = 119 AND chamber = 'house' AND number = 'H.R. 11270' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'H.R. 11270 (119th) is not on file; nothing to update';
    RETURN;
  END IF;

  UPDATE vr_measures SET status = 'enacted', updated_at = now() WHERE id = m_id AND status <> 'enacted';

  -- family_support (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'family_support' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'family_support', 'yea_supports', 'Title IV (Nutrition). Title IV reauthorizes SNAP and the other USDA nutrition programs, including the Commodity Supplemental Food Program, The Emergency Food Assistance Program, and the nutrition programs that buy food for schools, and Sec. 12611 allows whole milk in the school breakfast program. Same basis as H.R. 7567, whose family_support row reads "Reauthorizes SNAP and nutrition programs, the largest share of farm-bill spending." A yea enacts it. Signed into law December 23, 2026.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11270enr/html/BILLS-119hr11270enr.htm');
  END IF;

  -- enviro_balance (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'enviro_balance' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'enviro_balance', 'yea_supports', 'Title II (Conservation). Title II continues the working-lands conservation programs, including the Conservation Reserve Program, EQIP, the Conservation Stewardship Program, and the agricultural conservation easement programs, through FY2031. Same basis as H.R. 7567, whose enviro_balance row reads "Continues working-lands conservation programs." A yea enacts it. Signed into law December 23, 2026.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11270enr/html/BILLS-119hr11270enr.htm');
  END IF;

  -- gov_regulation (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_regulation' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_regulation', 'yea_supports', 'Title X, Sec. 10201, in the Regulatory Reform subtitle. Sec. 10201 amends FIFRA so plant biostimulants and nutritional chemicals are no longer regulated as pesticides, and Title XI, Sec. 11016 has the crop insurance board review and modify paperwork requirements for agents and producers to decrease burdens. Fewer federal rules and less paperwork is this key''s position, so a yea is scored Supports. Signed into law December 23, 2026.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11270enr/html/BILLS-119hr11270enr.htm');
  END IF;

  -- states_federal_power (yea_opposes)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'states_federal_power' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'states_federal_power', 'yea_opposes', 'Title XII, Sec. 12627(d) (National Uniformity). Sec. 12627(d) adds the new federal "natural cheese" labeling rule in section 403(aa) of the Federal Food, Drug, and Cosmetic Act to the national uniformity list in section 403A(a)(2), so no state may set a labeling requirement for that term that is not identical to the federal one. Sec. 12006 also orders USDA to report on state laws that set production standards for livestock raised in other states. Overriding state rules with a federal one runs against letting the state''s choice stand, so a yea is scored Opposes, as with H.R. 7567''s livestock preemption. Signed into law December 23, 2026.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11270enr/html/BILLS-119hr11270enr.htm');
  END IF;
END $$;
