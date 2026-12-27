-- -----------------------------------------------------------------------------
-- Executive Enactment Record - wave 19: President Donald Trump,
--    Executive Order 14387 (glyphosate and elemental phosphorus supply).
-- -----------------------------------------------------------------------------
-- Rolls forward from seed waves 1 through 18. Changes NO schema and edits no
-- applied migration: it inserts into vr_measures, vr_measure_issues, vr_positions
-- and vr_exec_action_status only, every insert is guarded, and re-applying is a
-- no-op.
--
-- Curated source of truth: db/exec-action-seed.json. scripts/test-exec-seed.mjs
-- reads waves 1 through 19 together and asserts that every citation, date and
-- issue key in that file appears in one of them.
--
--   EO 14387 (2026-02-18)  Promoting the National Defense by Ensuring an Adequate
--                          Supply of Elemental Phosphorus and Glyphosate-Based
--                          Herbicides, 91 FR 8703 (2026-02-23), FR Doc. 2026-03628.
--                          strong_defense advances (primary), rural_ag advances,
--                          pesticide_rules opposes,
--                          public_health_vs_chemical_liability opposes.
--
-- The December 23, 2026 presidential memorandum on agricultural practices and
-- pesticide registration reviews is NOT filed in this wave: it is not yet
-- published in the Federal Register or in GPO's Daily Compilation of
-- Presidential Documents, and whitehouse.gov is never cited as a source of
-- record. The Supreme Court's June 25, 2026 ruling in Monsanto v. Durnell is a
-- judicial action, not an executive action, and is not filed here.
--
-- Number, signing date, publication date, citation, URL and disposition note
-- are the Federal Register document record for 2026-03628.
--
-- pack-generation: derived - vr_measure_issues rows below are guarded by a
--   NOT EXISTS check on (measure_id, issue_key) so a re-run is a no-op.
--
-- APPEND-ONLY
-- No UPDATE, no DELETE, no ALTER.
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  m_executive_order_14387 integer;
  pos            integer;
  u              text;
  us             text;
BEGIN

  -- -----------------------------------------------------------------------------
  -- 1. Executive Order 14387 - Promoting the National Defense by Ensuring an Adequate Supply of Elemental Phosphorus and Glyphosate-Based Herbicides
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/02/23/2026-03628/promoting-the-national-defense-by-ensuring-an-adequate-supply-of-elemental-phosphorus-and';
  us := 'https://www.federalregister.gov/documents/2026/02/23/2026-03628/promoting-the-national-defense-by-ensuring-an-adequate-supply-of-elemental-phosphorus-and';

  SELECT id INTO m_executive_order_14387
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14387'
   LIMIT 1;

  IF m_executive_order_14387 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14387',
       'Promoting the National Defense by Ensuring an Adequate Supply of Elemental Phosphorus and Glyphosate-Based Herbicides',
       'Promoting the National Defense by Ensuring an Adequate Supply of Elemental Phosphorus and Glyphosate-Based Herbicides',
       'Signed 2026-02-18 and published at 91 FR 8703 on 2026-02-23. Delegated Defense Production Act priority and allocation authority to the Secretary of Agriculture to ensure a continued and adequate domestic supply of elemental phosphorus and glyphosate-based herbicides, and conferred the immunity provided in section 707 of that Act.',
       NULL, TIMESTAMPTZ '2026-02-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder":"14387","frCitation":"91 FR 8703","frDocumentNumber":"2026-03628"}'::jsonb)
    RETURNING id INTO m_executive_order_14387;
    RAISE NOTICE 'created vr_measures Executive Order 14387 as id %', m_executive_order_14387;
  END IF;

  IF m_executive_order_14387 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14387 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14387, 'strong_defense', 90, true, 'yea_supports',
         'Section 1 finds that elemental phosphorus "is pervasive in defense supply chains and is therefore crucial to military readiness and national defense". Section 2(a) delegates the President''s section 101 Defense Production Act authority over priorities and allocation for these materials to the Secretary of Agriculture, and section 2(b) directs the Secretary to use it "in consultation with the Secretary of War". Securing a defense industrial-base input is what this key records.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14387 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14387, 'rural_ag', 75, false, 'yea_supports',
         'Section 1 states that glyphosate-based herbicides "play a critical role in maintaining America''s agricultural advantage by enabling farmers to efficiently and cost-effectively produce food and livestock feed" and allow "United States farmers and ranchers to maintain high yields and low production costs". Section 2 gives the Secretary of Agriculture authority to ensure a continued and adequate supply. Removing a cost and supply risk for working farms is the direction this key records as advancing.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14387 AND issue_key = 'pesticide_rules') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14387, 'pesticide_rules', 70, false, 'yea_opposes',
         'Section 1 says there is "no direct one-for-one chemical alternative to glyphosate-based herbicides" and that "any major restrictions in access to glyphosate-based herbicides would result in economic losses for growers". Section 2(d) directs that the Secretary "shall ensure that any order, rule, or regulation issued under this section does not place the corporate viability of any domestic producer of elemental phosphorus or glyphosate-based herbicides at risk." Setting federal policy against restricting the most widely used herbicide runs against this key''s pole of keeping strong federal review of pesticides.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14387 AND issue_key = 'public_health_vs_chemical_liability') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14387, 'public_health_vs_chemical_liability', 65, false, 'yea_opposes',
         'Section 3, headed Immunity, states: "This order confers all immunity provided for in section 707 of the Act (50 U.S.C. 4557)." Section 707 shields a person from liability for damages or penalties for acts or failures to act resulting from compliance with an order issued under the Act. Granting that immunity runs against this key''s pole of keeping chemical and pesticide makers answerable in court.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14387, 'trump', 'issued', true, TIMESTAMPTZ '2026-02-18T00:00:00Z', u,
       'Signed Executive Order 14387 on 2026-02-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14387 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-02-23T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Executive Order 14387 document record, 91 FR 8703',
             us,
             'Signed February 18, 2026 and published February 23, 2026 at 91 FR 8703. The register''s record for this document carries only the cross-reference ''See: EO 13603, March 16, 2012'' and no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-02-23T00:00:00Z');
    END IF;
  END IF;
END $$;
