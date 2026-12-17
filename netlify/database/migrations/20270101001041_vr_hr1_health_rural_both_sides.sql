-- ---------------------------------------------------------------------------
-- H.R. 1 (119th, P.L. 119-21), rural health: health_rural filed BOTH ways (data only)
-- ---------------------------------------------------------------------------
-- Approved audit fix. 20261124000000_vr_obbba_hr1_full_lens.sql read health_rural
-- and did not file it, because the act runs both ways on it and the old unique
-- index allowed only one support_meaning per (measure, issue). That index was
-- replaced by (measure_id, issue_key, support_meaning) in
-- 20261214000000_vr_seed_baaja_s5653.sql, so both sides can now be on file.
--
-- WHAT IT DOES.
--   1. Provision row, yea_supports: Sec. 71401 appropriates $10,000,000,000 for
--      each of fiscal years 2026 through 2030 to the Rural Health Transformation
--      Program. One idea, counts 1.
--   2. Provision row, yea_opposes: Secs. 71115 and 71116 phase down the provider
--      taxes and State directed payments that finance hospitals, including rural
--      ones. Filed as one row, the same way the gov_services row already groups
--      "Secs. 71115-16". Counts 1.
--   3. Two vr_measure_issues rows for health_rural, one per side. No weight or
--      primary value is set; those columns keep their defaults.
--
-- NO WEIGHTS. Each separate idea counts 1 on its side. With the both-sides fix in
-- stance-helpers.js, a yea on H.R. 1 counts 1 support and 1 oppose on health_rural.
-- db/vr-issue-seed.json is not changed for H.R. 1: its rows live in migrations,
-- as 20261124000000 already notes.
-- Idempotent: every insert is guarded.
-- pack-generation: derived - an inserted vr_measure_issues row moves mappingVersion().

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE congress = 119 AND chamber = 'house' AND number = 'H.R. 1'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'H.R. 1 (119th, house) is not on file; nothing to map';
    RETURN;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Rural Health Transformation Program (Sec. 71401)') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Rural Health Transformation Program (Sec. 71401)',
      'Sec. 71401 appropriates $10,000,000,000 for each of fiscal years 2026 through 2030 to a Rural Health Transformation Program for states. A yea funds it.',
      'health_rural', 'yea_supports', 'https://www.govinfo.gov/content/pkg/PLAW-119publ21/html/PLAW-119publ21.htm', 910);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Provider tax and State directed payment limits (Secs. 71115-16)') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Provider tax and State directed payment limits (Secs. 71115-16)',
      'Sec. 71115 phases down the provider taxes States use to help pay for Medicaid, and Sec. 71116 limits State directed payments to providers. Both are sources of funding for hospitals, including rural hospitals. A yea enacts the limits.',
      'health_rural', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/PLAW-119publ21/html/PLAW-119publ21.htm', 911);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'health_rural' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'health_rural', 'yea_supports',
      'Sec. 71401 appropriates $10,000,000,000 for each of fiscal years 2026 through 2030 to a Rural Health Transformation Program. A yea funds it. The same act also limits hospital funding in Secs. 71115 and 71116, filed on the other side of this topic.',
      'https://www.govinfo.gov/content/pkg/PLAW-119publ21/html/PLAW-119publ21.htm');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'health_rural' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'health_rural', 'yea_opposes',
      'Secs. 71115 and 71116 phase down the provider taxes and State directed payments that finance hospitals, including rural hospitals. A yea enacts those limits. The same act also funds the Rural Health Transformation Program in Sec. 71401, filed on the other side of this topic.',
      'https://www.govinfo.gov/content/pkg/PLAW-119publ21/html/PLAW-119publ21.htm');
  END IF;
END $$;
