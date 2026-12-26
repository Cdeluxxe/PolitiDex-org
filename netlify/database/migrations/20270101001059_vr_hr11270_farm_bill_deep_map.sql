-- ────────────────────────────────────────────────────────────────────────────
-- H.R. 11270 (119th Congress, Farm Bill) — full canonical issue deep map
-- ────────────────────────────────────────────────────────────────────────────
-- Adds 16 confirmed canonical issue mappings (bringing H.R. 11270 from 6 to 22
-- vr_measure_issues rows) covering rural child care, rural health, broadband,
-- GMO/biotech rules, forestry permitting reform, wildfire/disaster resilience,
-- climate/REAP clean energy, tribal consultation, China/foreign adversary
-- farmland restrictions, SNAP/USDA spending offsets, E15/biofuel energy,
-- Title III export trade, Title II conservation, Title IV nutrition/food safety,
-- and Title VI rural water infrastructure.
--
-- Idempotent: every insert is guarded by NOT EXISTS.
-- MERGE ORDER. Migration 20270101001059. Sorts after 20270101001058_fix_hb285_water_direction.sql.
-- pack-generation: derived — inserted vr_measure_issues rows move mappingVersion() in netlify/lib/vr-pack.ts.

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE congress = 119 AND chamber = 'house' AND number = 'H.R. 11270' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'H.R. 11270 (119th) is not on file; nothing to map';
    RETURN;
  END IF;

  -- child_care (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'child_care' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'child_care', 'yea_supports', 'Title VI (Rural Development) authorizes and expands USDA rural child care facility grants and loans to increase child care access in rural communities. A yea enacts it. Passed House Dec 11, 2026 (376-43, Roll 355).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11270eh/html/BILLS-119hr11270eh.htm');
  END IF;

  -- health_rural (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'health_rural' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'health_rural', 'yea_supports', 'Title VI (Rural Development) reauthorizes distance learning and telemedicine grants and supports USDA financing and refinancing for rural hospitals and health care facilities. A yea enacts it. Passed House Dec 11, 2026 (376-43, Roll 355).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11270eh/html/BILLS-119hr11270eh.htm');
  END IF;

  -- broadband (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'broadband' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'broadband', 'yea_supports', 'Title VI (Rural Development) reauthorizes and updates the ReConnect Rural Broadband Program, middle-mile broadband grants, and Community Connect grants through FY2031. A yea enacts it. Passed House Dec 11, 2026 (376-43, Roll 355).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11270eh/html/BILLS-119hr11270eh.htm');
  END IF;

  -- gmo_rules (yea_opposes)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gmo_rules' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'gmo_rules', 'yea_opposes', 'Title X (Horticulture and Biotechnology) broadens exemptions for plant-incorporated protectants and bioengineered agricultural traits from FIFRA registration and safety review. Loosening GMO safety review scores Opposes. Passed House Dec 11, 2026 (376-43, Roll 355).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11270eh/html/BILLS-119hr11270eh.htm');
  END IF;

  -- permitting_reform (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'permitting_reform' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'permitting_reform', 'yea_supports', 'Title VIII (Forestry) creates and expands categorical exclusions from NEPA environmental review for hazard-tree removal, fuel breaks, and utility right-of-way vegetation management on National Forest lands. A yea speeds up federal permitting. Passed House Dec 11, 2026 (376-43, Roll 355).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11270eh/html/BILLS-119hr11270eh.htm');
  END IF;

  -- disaster_resilience (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'disaster_resilience' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'disaster_resilience', 'yea_supports', 'Title VIII (Forestry) and Title I/XI reauthorize cross-boundary wildfire mitigation, watershed restoration, and agricultural disaster assistance programs through FY2031. A yea enacts it. Passed House Dec 11, 2026 (376-43, Roll 355).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11270eh/html/BILLS-119hr11270eh.htm');
  END IF;

  -- climate_action (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'climate_action' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'climate_action', 'yea_supports', 'Title IX (Energy) and Title II (Conservation) reauthorize the Rural Energy for America Program (REAP) for renewable energy and energy efficiency improvements alongside voluntary conservation stewardship practices. A yea enacts it. Passed House Dec 11, 2026 (376-43, Roll 355).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11270eh/html/BILLS-119hr11270eh.htm');
  END IF;

  -- tribal_consultation (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tribal_consultation' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'tribal_consultation', 'yea_supports', 'Title VIII (Forestry) and Title XII (Miscellaneous) expand tribal forestry co-management, self-determination demonstration projects, and USDA government-to-government consultation on tribal lands and programs. A yea enacts it. Passed House Dec 11, 2026 (376-43, Roll 355).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11270eh/html/BILLS-119hr11270eh.htm');
  END IF;

  -- china_policy (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'china_policy' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'china_policy', 'yea_supports', 'Title XII (Miscellaneous, Secs. 12401-12404) strengthens USDA foreign-adversary farmland disclosure, CFIUS information sharing, and restrictions targeting Chinese and other foreign-adversary entities in U.S. agriculture. A yea tightens limits on China. Passed House Dec 11, 2026 (376-43, Roll 355).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11270eh/html/BILLS-119hr11270eh.htm');
  END IF;

  -- cut_spending (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cut_spending' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'cut_spending', 'yea_supports', 'Title IV (Nutrition, Sec. 4102) and budget offset provisions adjust state SNAP cost-sharing tied to payment error rates and tighten USDA program spending controls to offset farm bill reauthorization costs. A yea enacts the spending offsets. Passed House Dec 11, 2026 (376-43, Roll 355).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11270eh/html/BILLS-119hr11270eh.htm');
  END IF;

  -- energy_production (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'energy_production', 'yea_supports', 'Title IX (Energy) and fuel provisions support year-round E15 ethanol fuel availability and domestic biofuel and biobased energy production. A yea expands domestic fuel and energy supply. Passed House Dec 11, 2026 (376-43, Roll 355).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11270eh/html/BILLS-119hr11270eh.htm');
  END IF;

  -- econ_trade (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'econ_trade' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'econ_trade', 'yea_supports', 'Title III (Trade) reauthorizes and expands USDA agricultural export promotion programs, including the Market Access Program (MAP) and Foreign Market Development (FMD) Cooperator Program, to defend U.S. farm exports. A yea enacts it. Passed House Dec 11, 2026 (376-43, Roll 355).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11270eh/html/BILLS-119hr11270eh.htm');
  END IF;

  -- lands_preserve (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_preserve' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_preserve', 'yea_supports', 'Title II (Conservation) reauthorizes core USDA conservation programs including CRP, EQIP, CSP, and ACEP to protect working agricultural lands, wetlands, and wildlife habitat through FY2031. A yea enacts it. Passed House Dec 11, 2026 (376-43, Roll 355).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11270eh/html/BILLS-119hr11270eh.htm');
  END IF;

  -- food_drug_safety (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'food_drug_safety' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'food_drug_safety', 'yea_supports', 'Title IV (Nutrition) and Title XII reauthorize USDA nutrition assistance programs, food distribution, specialty crop food-safety initiatives, and agricultural inspection oversight. A yea enacts it. Passed House Dec 11, 2026 (376-43, Roll 355).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11270eh/html/BILLS-119hr11270eh.htm');
  END IF;

  -- infrastructure (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'infrastructure' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'infrastructure', 'yea_supports', 'Title VI (Rural Development) reauthorizes USDA rural water, waste disposal, and wastewater facility infrastructure grants and loans through FY2031. A yea enacts it. Passed House Dec 11, 2026 (376-43, Roll 355).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11270eh/html/BILLS-119hr11270eh.htm');
  END IF;

  -- water (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 'yea_supports', 'Title II (Conservation) and Title VI (Rural Development) fund watershed protection, agricultural water conservation practices, and rural water supply and wastewater treatment programs. A yea enacts it. Passed House Dec 11, 2026 (376-43, Roll 355).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11270eh/html/BILLS-119hr11270eh.htm');
  END IF;
END $$;
