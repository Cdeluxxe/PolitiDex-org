-- ─────────────────────────────────────────────────────────────────────────────
-- vr_measure_issues — Utah Gov. Spencer Cox
-- Map Executive Order 2026-03 to datacenter_power
-- ─────────────────────────────────────────────────────────────────────────────
-- datacenter_power ("Make Data Centers Pay for Their Power"): make data centers
-- pay for the power and grid upgrades they need so other customers' bills don't
-- rise. On this key yea_supports is the ratepayer guardrail.
--
-- Executive Order 2026-03 (May 29, 2026), "Establishing a Higher Bar for Data
-- Center Development in Utah":
--   Whereas clause: "Utah is committed to protecting utility ratepayers by
--   ensuring that data center development does not shift the costs of new
--   energy infrastructure onto existing households and businesses."
--   Section 4.b.v lists "Protect utility ratepayers" as a Framework principle,
--   and Section 5.a requires agencies to adhere to the Framework in matters
--   related to data centers.
-- Source: https://governor.utah.gov/wp-content/uploads/2026.05.29-EO-Higher-Bar-for-Data-Center-Development-1.pdf
-- Idempotent via NOT EXISTS.
-- ─────────────────────────────────────────────────────────────────────────────

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2026-03'
     AND title ILIKE '%Higher Bar for Data Center%' LIMIT 1;
  IF m_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', false, 'yea_supports',
      'Executive Order 2026-03 commits the state to protecting utility ratepayers by ensuring data center development does not shift the costs of new energy infrastructure onto existing households and businesses. Protecting utility ratepayers is a principle of its Data Center Framework, which agencies must follow on data centers.',
      'https://governor.utah.gov/wp-content/uploads/2026.05.29-EO-Higher-Bar-for-Data-Center-Development-1.pdf');
  END IF;
END $$;
