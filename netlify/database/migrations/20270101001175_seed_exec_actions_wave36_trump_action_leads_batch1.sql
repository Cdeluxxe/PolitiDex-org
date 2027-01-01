-- -----------------------------------------------------------------------------
-- Executive Enactment Record - wave 36: Trump action leads, batch 1, slice A.
--    Adds the July 3, 2026 Executive Grant of Clemency for Adam R. Kidan, cited
--    to the signed warrant published by the Office of the Pardon Attorney.
--    The direction correction for Proclamation 10887 is a separate forward migration.
-- -----------------------------------------------------------------------------
-- Curated source of truth: db/exec-action-seed.json. The insert is guarded and
-- re-applying is a no-op. The direction correction for Proclamation 10887 lives in 20270101001125, a forward UPDATE guarded
-- so it only fires while the row still holds the old direction. Wave 31 is
-- applied and frozen, so it is not edited.
--
-- Issue mappings carry no weight.
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  m_kidan        integer;
  pos            integer;
  u              text;
BEGIN
  u := 'https://www.justice.gov/pardon/media/1451196/dl?inline';
  SELECT id INTO m_kidan
    FROM vr_measures
   WHERE chamber = 'executive'
     AND number = 'Executive Grant of Clemency, Adam R. Kidan'
   LIMIT 1;
  IF m_kidan IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Executive Grant of Clemency, Adam R. Kidan',
       'Executive Grant of Clemency for Adam R. Kidan',
       'Executive Grant of Clemency for Adam R. Kidan',
       'Granted July 3, 2026. Granted a full and unconditional pardon to Adam R. Kidan, convicted of wire fraud and mail fraud conspiracy, whose sentence included $21,701,015.45 in restitution.',
       NULL, TIMESTAMPTZ '2026-07-03T00:00:00Z', NULL, 'enacted',
       u, 'U.S. Department of Justice, Office of the Pardon Attorney: Executive Grant of Clemency for Adam R. Kidan, July 3, 2026',
       '{"clemencyWarrant":"1451196"}'::jsonb)
    RETURNING id INTO m_kidan;
  END IF;

  IF m_kidan IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_kidan AND issue_key = 'pardon_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_kidan, 'pardon_power', true, 'yea_opposes',
         'The warrant grants Adam R. Kidan a full and unconditional pardon for the offenses in United States v. Kidan, et al., 0:05-CR-60204. The Office of the Pardon Attorney lists the sentence as 70 months'' imprisonment, three years'' supervised release and $21,701,015.45 restitution. pardon_power is about limiting the pardon power; granting this pardon uses that power, so the action works against limiting it and is recorded as opposes.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_kidan, 'trump', 'issued', true, TIMESTAMPTZ '2026-07-03T00:00:00Z', u,
       'Granted the pardon on 2026-07-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_kidan AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-07-03T00:00:00Z', 'Granted by the President and recorded by the Office of the Pardon Attorney', 'U.S. Department of Justice, Office of the Pardon Attorney: Executive Grant of Clemency for Adam R. Kidan, July 3, 2026', u, 'Signed July 3, 2026 and published by the Office of the Pardon Attorney, which lists the grant under July 3, 2026. The grant is not published in the Federal Register, so this describes the signed warrant and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-07-03T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;
END $$;

