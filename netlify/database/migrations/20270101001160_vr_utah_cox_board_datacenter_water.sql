-- ─────────────────────────────────────────────────────────────────────────────
-- vr_measure_issues — Utah Gov. Spencer Cox
-- Map board-approved data center projects to datacenter_water
-- ─────────────────────────────────────────────────────────────────────────────
-- On datacenter_water, yea_supports means a guardrail that limits or discloses
-- data center water use (issue-map.js: "Limit Data Center Water Use").
-- 20270101001153 left these three board approvals off datacenter_water only
-- because Cox's stance on that key was coded mixed. That stance is now support
-- (his May 29, 2026 Executive Order 2026-03: protect water resources "by
-- ensuring that water consumption is not increased"), so the approvals are
-- mapped here from the same filed plans already used for statewide water.
-- Planning counts in full, even while an application is pending.
--
--   1. Stratos (MIDA, Apr. 24, 2026): change application a55167 plans up to
--      1,712 acre-feet a year of diversion and 986.55 acre-feet a year of
--      depletion, with 11 cooling towers. yea_opposes.
--   2. Creekstone (GOEO, Apr. 9, 2026): Delta City will serve up to 85
--      acre-feet a year at full buildout. yea_opposes.
--   3. Google Milford (UIPA, Dec. 28, 2026): the incentive proposal plans up
--      to 360 acre-feet a year. yea_opposes.
--
-- datacenter_power is not added: none of the three approvals records who pays
-- for the power or grid upgrades.
-- Idempotent via NOT EXISTS.
-- ─────────────────────────────────────────────────────────────────────────────

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'MIDA-2026-STRATOS' LIMIT 1;
  IF m_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', false, 'yea_opposes',
      'The MIDA board approved the Stratos data center plan, and its filed water application a55167 plans up to 1,712 acre-feet a year of diversion and 986.55 acre-feet a year of depletion with 11 cooling towers. Approving a data center plan with that planned water use runs against limiting data center water use.',
      'https://www.waterrights.utah.gov/search/?q=a55167');
  END IF;

  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2026-CREEKSTONE' LIMIT 1;
  IF m_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', false, 'yea_opposes',
      'The GOEO board awarded tax credits for Creekstone''s planned Millard County data center, and Delta City''s Dec. 7, 2026 letter agrees to supply it up to 85 acre-feet a year at full buildout. Approving a data center with that planned water use runs against limiting data center water use.',
      'https://storage.googleapis.com/proudcity/deltacityut/2026/12/creekstone_delta_will_serve_letter_12.07.2026-8f3c4284.pdf');
  END IF;

  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'UIPA-2026-GOOGLE-MILFORD' LIMIT 1;
  IF m_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', false, 'yea_opposes',
      'The UIPA board approved a tax incentive for Google''s planned Milford data center, and Google''s proposal plans water use of up to 360 acre-feet a year. Approving a data center with that planned water use runs against limiting data center water use.',
      'https://www.utah.gov/pmn/files/1535701.pdf');
  END IF;
END $$;
