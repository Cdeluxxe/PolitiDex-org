-- ─────────────────────────────────────────────────────────────────────────────
-- ✒️ Executive Enactment Record — wave 17: President Donald Trump flagship
--    gap fill — eight 2025 executive orders on issues he had stated a position
--    on but that held no formal action of their own.
-- ─────────────────────────────────────────────────────────────────────────────
-- Rolls forward from seed waves 1 through 16. Changes NO schema and edits no
-- applied migration: it inserts into vr_measures, vr_measure_issues, vr_positions
-- and vr_exec_action_status only, every insert is guarded, and re-applying is a
-- no-op.
--
-- Curated source of truth: db/exec-action-seed.json. scripts/test-exec-seed.mjs
-- reads waves 1 through 17 together and asserts that every citation, date and
-- issue key in that file appears in one of them.
--
-- WHY THIS WAVE EXISTS
-- These eight keys held a stated position for the President and no formal action
-- mapped to them, so each read as "stated, no action yet". Each order below is
-- the President's own instrument on that key. No key, pole, class or measure
-- type is added.
--
--   EO 14224 (2025-03-01)  Designating English as the Official Language of the
--                          United States, 90 FR 11363. english_official_language advances.
--   EO 14201 (2025-02-05)  Keeping Men Out of Women's Sports, 90 FR 9279.
--                          trans_athletes opposes.
--   EO 14216 (2025-02-18)  Expanding Access to In Vitro Fertilization, 90 FR 10451.
--                          ivf_access advances.
--   EO 14291 (2025-05-01)  Establishment of the Religious Liberty Commission,
--                          90 FR 19417. religious_liberty advances.
--   EO 14192 (2025-01-31)  Unleashing Prosperity Through Deregulation, 90 FR 9065.
--                          gov_regulation advances.
--   EO 14302 (2025-05-23)  Reinvigorating the Nuclear Industrial Base, 90 FR 22595.
--                          nuclear_power advances.
--   EO 14288 (2025-04-28)  Strengthening and Unleashing America's Law Enforcement
--                          To Pursue Criminals and Protect Innocent Citizens,
--                          90 FR 18765. back_police advances.
--   EO 14296 (2025-05-09)  Keeping Promises to Veterans and Establishing a
--                          National Center for Warrior Independence, 90 FR 20369.
--                          veterans advances.
--
-- Numbers, signing dates, publication dates, citations and URLs are the Federal
-- Register document records (API listing of Donald Trump executive orders).
--
-- pack-generation: derived — vr_measure_issues rows below are guarded by a
--   NOT EXISTS check on (measure_id, issue_key) so a re-run is a no-op. The
--   unique index vr_measure_issues_unique was widened by 20261214000000 from
--   (measure_id, issue_key) to (measure_id, issue_key, support_meaning), so the
--   ON CONFLICT (measure_id, issue_key) that waves 1-14 used no longer matches
--   any constraint (42P10). Waves 15 and 16 guard issue rows the same way.
--
-- APPEND-ONLY
-- No UPDATE, no DELETE, no ALTER. Every measure lookup is a guarded SELECT, every
-- issue insert is guarded by a NOT EXISTS, every position insert carries
-- ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING, and every
-- standing row is guarded by a NOT EXISTS.
-- ─────────────────────────────────────────────────────────────────────────────

DO $$
DECLARE
  m_eo14224      integer;
  m_eo14201      integer;
  m_eo14216      integer;
  m_eo14291      integer;
  m_eo14192      integer;
  m_eo14302      integer;
  m_eo14288      integer;
  m_eo14296      integer;
  pos            integer;
  u              text;
  us             text;
BEGIN

  -- ═══════════════════════════════════════════════════════════════════════════
  -- A. Executive Order 14224 — Designating English as the Official Language of the United States
  -- ═══════════════════════════════════════════════════════════════════════════
  u  := 'https://www.federalregister.gov/documents/2025/03/06/2025-03694/designating-english-as-the-official-language-of-the-united-states';
  us := 'https://www.federalregister.gov/documents/2025/03/06/2025-03694/designating-english-as-the-official-language-of-the-united-states';

  SELECT id INTO m_eo14224
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14224'
   LIMIT 1;

  IF m_eo14224 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14224',
       'Designating English as the Official Language of the United States',
       'Designating English as the Official Language of the United States',
       'Signed 2025-03-01 and published at 90 FR 11363 on 2025-03-06. Designated English as the official language of the United States.',
       NULL, TIMESTAMPTZ '2025-03-01T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14224", "frCitation": "90 FR 11363", "frDocumentNumber": "2025-03694"}'::jsonb)
    RETURNING id INTO m_eo14224;
    RAISE NOTICE 'created vr_measures Executive Order 14224 as id %', m_eo14224;
  END IF;

  IF m_eo14224 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_eo14224 AND issue_key = 'english_official_language') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_eo14224, 'english_official_language', 90, true, 'yea_supports',
         'Section 1 states that ''it is in America''s best interest for the Federal Government to designate one—and only one—official language'' and concludes, ''Accordingly, this order designates English as the official language of the United States.'' Section 3 carries out the designation and revokes Executive Order 13166.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_eo14224, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-01T00:00:00Z', u,
       'Signed Executive Order 14224 on 2025-03-01. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_eo14224 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-06T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14224 document record, 90 FR 11363',
             us,
             'Signed March 1, 2025 and published March 6, 2025 at 90 FR 11363. The register''s record for this order carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This describes the order''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-03-06T00:00:00Z');
    END IF;
  END IF;

  -- ═══════════════════════════════════════════════════════════════════════════
  -- B. Executive Order 14201 — Keeping Men Out of Women's Sports
  -- ═══════════════════════════════════════════════════════════════════════════
  u  := 'https://www.federalregister.gov/documents/2025/02/11/2025-02513/keeping-men-out-of-womens-sports';
  us := 'https://www.federalregister.gov/documents/2025/02/11/2025-02513/keeping-men-out-of-womens-sports';

  SELECT id INTO m_eo14201
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14201'
   LIMIT 1;

  IF m_eo14201 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14201',
       'Keeping Men Out of Women''s Sports',
       'Keeping Men Out of Women''s Sports',
       'Signed 2025-02-05 and published at 90 FR 9279 on 2025-02-11. Made it federal policy to oppose participation by athletes born male in women''s sports and to pull federal funds from programs that allow it.',
       NULL, TIMESTAMPTZ '2025-02-05T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14201", "frCitation": "90 FR 9279", "frDocumentNumber": "2025-02513"}'::jsonb)
    RETURNING id INTO m_eo14201;
    RAISE NOTICE 'created vr_measures Executive Order 14201 as id %', m_eo14201;
  END IF;

  IF m_eo14201 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_eo14201 AND issue_key = 'trans_athletes') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_eo14201, 'trans_athletes', 90, true, 'yea_opposes',
         'Section 1 states: ''it is the policy of the United States to rescind all funds from educational programs that deprive women and girls of fair athletic opportunities'' and ''It shall also be the policy of the United States to oppose male competitive participation in women''s sports more broadly.'' Section 3 directs the Secretary of Education to enforce that policy under Title IX, and section 4 addresses sport governing bodies.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_eo14201, 'trump', 'issued', true, TIMESTAMPTZ '2025-02-05T00:00:00Z', u,
       'Signed Executive Order 14201 on 2025-02-05. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_eo14201 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-11T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14201 document record, 90 FR 9279',
             us,
             'Signed February 5, 2025 and published February 11, 2025 at 90 FR 9279. The register''s record for this order carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This describes the order''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-11T00:00:00Z');
    END IF;
  END IF;

  -- ═══════════════════════════════════════════════════════════════════════════
  -- C. Executive Order 14216 — Expanding Access to In Vitro Fertilization
  -- ═══════════════════════════════════════════════════════════════════════════
  u  := 'https://www.federalregister.gov/documents/2025/02/24/2025-03064/expanding-access-to-in-vitro-fertilization';
  us := 'https://www.federalregister.gov/documents/2025/02/24/2025-03064/expanding-access-to-in-vitro-fertilization';

  SELECT id INTO m_eo14216
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14216'
   LIMIT 1;

  IF m_eo14216 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14216',
       'Expanding Access to In Vitro Fertilization',
       'Expanding Access to In Vitro Fertilization',
       'Signed 2025-02-18 and published at 90 FR 10451 on 2025-02-24. Set a policy of reliable access to IVF and directed recommendations to lower its cost and ease barriers to treatment.',
       NULL, TIMESTAMPTZ '2025-02-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14216", "frCitation": "90 FR 10451", "frDocumentNumber": "2025-03064"}'::jsonb)
    RETURNING id INTO m_eo14216;
    RAISE NOTICE 'created vr_measures Executive Order 14216 as id %', m_eo14216;
  END IF;

  IF m_eo14216 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_eo14216 AND issue_key = 'ivf_access') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_eo14216, 'ivf_access', 90, true, 'yea_supports',
         'Section 1 states: ''it is the policy of my Administration to ensure reliable access to IVF treatment, including by easing unnecessary statutory or regulatory burdens to make IVF treatment drastically more affordable.'' Section 2 directs the Assistant to the President for Domestic Policy to submit recommendations within 90 days.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_eo14216, 'trump', 'issued', true, TIMESTAMPTZ '2025-02-18T00:00:00Z', u,
       'Signed Executive Order 14216 on 2025-02-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_eo14216 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-24T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14216 document record, 90 FR 10451',
             us,
             'Signed February 18, 2025 and published February 24, 2025 at 90 FR 10451. The register''s record for this order carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This describes the order''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-24T00:00:00Z');
    END IF;
  END IF;

  -- ═══════════════════════════════════════════════════════════════════════════
  -- D. Executive Order 14291 — Establishment of the Religious Liberty Commission
  -- ═══════════════════════════════════════════════════════════════════════════
  u  := 'https://www.federalregister.gov/documents/2025/05/07/2025-08134/establishment-of-the-religious-liberty-commission';
  us := 'https://www.federalregister.gov/documents/2025/05/07/2025-08134/establishment-of-the-religious-liberty-commission';

  SELECT id INTO m_eo14291
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14291'
   LIMIT 1;

  IF m_eo14291 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14291',
       'Establishment of the Religious Liberty Commission',
       'Establishment of the Religious Liberty Commission',
       'Signed 2025-05-01 and published at 90 FR 19417 on 2025-05-07. Established a Religious Liberty Commission and made vigorous enforcement of federal religious-liberty protections executive-branch policy.',
       NULL, TIMESTAMPTZ '2025-05-01T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14291", "frCitation": "90 FR 19417", "frDocumentNumber": "2025-08134"}'::jsonb)
    RETURNING id INTO m_eo14291;
    RAISE NOTICE 'created vr_measures Executive Order 14291 as id %', m_eo14291;
  END IF;

  IF m_eo14291 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_eo14291 AND issue_key = 'religious_liberty') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_eo14291, 'religious_liberty', 80, true, 'yea_supports',
         'Section 1 states: ''It shall be the policy of the executive branch to vigorously enforce the historic and robust protections for religious liberty enshrined in Federal law.'' Section 2 establishes the Religious Liberty Commission. Weight is reduced because the commission advises rather than itself changing a legal protection.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_eo14291, 'trump', 'issued', true, TIMESTAMPTZ '2025-05-01T00:00:00Z', u,
       'Signed Executive Order 14291 on 2025-05-01. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_eo14291 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-05-07T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14291 document record, 90 FR 19417',
             us,
             'Signed May 1, 2025 and published May 7, 2025 at 90 FR 19417. The register''s record for this order carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This describes the order''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-05-07T00:00:00Z');
    END IF;
  END IF;

  -- ═══════════════════════════════════════════════════════════════════════════
  -- E. Executive Order 14192 — Unleashing Prosperity Through Deregulation
  -- ═══════════════════════════════════════════════════════════════════════════
  u  := 'https://www.federalregister.gov/documents/2025/02/06/2025-02345/unleashing-prosperity-through-deregulation';
  us := 'https://www.federalregister.gov/documents/2025/02/06/2025-02345/unleashing-prosperity-through-deregulation';

  SELECT id INTO m_eo14192
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14192'
   LIMIT 1;

  IF m_eo14192 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14192',
       'Unleashing Prosperity Through Deregulation',
       'Unleashing Prosperity Through Deregulation',
       'Signed 2025-01-31 and published at 90 FR 9065 on 2025-02-06. Set a policy of significantly reducing the cost of complying with federal regulations and required at least 10 prior regulations to be identified for elimination for each new one issued.',
       NULL, TIMESTAMPTZ '2025-01-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14192", "frCitation": "90 FR 9065", "frDocumentNumber": "2025-02345"}'::jsonb)
    RETURNING id INTO m_eo14192;
    RAISE NOTICE 'created vr_measures Executive Order 14192 as id %', m_eo14192;
  END IF;

  IF m_eo14192 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_eo14192 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_eo14192, 'gov_regulation', 90, true, 'yea_supports',
         'Section 1 states: ''It is the policy of my Administration to significantly reduce the private expenditures required to comply with Federal regulations'' and ''for each new regulation issued, at least 10 prior regulations be identified for elimination.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_eo14192, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-31T00:00:00Z', u,
       'Signed Executive Order 14192 on 2025-01-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_eo14192 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-06T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14192 document record, 90 FR 9065',
             us,
             'Signed January 31, 2025 and published February 6, 2025 at 90 FR 9065. The register''s record for this order carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This describes the order''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-06T00:00:00Z');
    END IF;
  END IF;

  -- ═══════════════════════════════════════════════════════════════════════════
  -- F. Executive Order 14302 — Reinvigorating the Nuclear Industrial Base
  -- ═══════════════════════════════════════════════════════════════════════════
  u  := 'https://www.federalregister.gov/documents/2025/05/29/2025-09801/reinvigorating-the-nuclear-industrial-base';
  us := 'https://www.federalregister.gov/documents/2025/05/29/2025-09801/reinvigorating-the-nuclear-industrial-base';

  SELECT id INTO m_eo14302
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14302'
   LIMIT 1;

  IF m_eo14302 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14302',
       'Reinvigorating the Nuclear Industrial Base',
       'Reinvigorating the Nuclear Industrial Base',
       'Signed 2025-05-23 and published at 90 FR 22595 on 2025-05-29. Directed action to rebuild the nuclear energy industrial base, including fuel supply, faster licensing of advanced reactors, and restarting or building nuclear plants.',
       NULL, TIMESTAMPTZ '2025-05-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14302", "frCitation": "90 FR 22595", "frDocumentNumber": "2025-09801"}'::jsonb)
    RETURNING id INTO m_eo14302;
    RAISE NOTICE 'created vr_measures Executive Order 14302 as id %', m_eo14302;
  END IF;

  IF m_eo14302 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_eo14302 AND issue_key = 'nuclear_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_eo14302, 'nuclear_power', 90, true, 'yea_supports',
         'Section 1 states: ''Swift and decisive action is required to jumpstart America''s nuclear energy industrial base'' including ''improving the efficiency with which advanced nuclear reactors are licensed.'' Section 4 addresses funding for restart, completion, uprate, or construction of nuclear plants.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_eo14302, 'trump', 'issued', true, TIMESTAMPTZ '2025-05-23T00:00:00Z', u,
       'Signed Executive Order 14302 on 2025-05-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_eo14302 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-05-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14302 document record, 90 FR 22595',
             us,
             'Signed May 23, 2025 and published May 29, 2025 at 90 FR 22595. The register''s record for this order carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This describes the order''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-05-29T00:00:00Z');
    END IF;
  END IF;

  -- ═══════════════════════════════════════════════════════════════════════════
  -- G. Executive Order 14288 — Strengthening and Unleashing America's Law Enforcement To Pursue Criminals and Protect Innocent Citizens
  -- ═══════════════════════════════════════════════════════════════════════════
  u  := 'https://www.federalregister.gov/documents/2025/05/02/2025-07790/strengthening-and-unleashing-americas-law-enforcement-to-pursue-criminals-and-protect-innocent';
  us := 'https://www.federalregister.gov/documents/2025/05/02/2025-07790/strengthening-and-unleashing-americas-law-enforcement-to-pursue-criminals-and-protect-innocent';

  SELECT id INTO m_eo14288
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14288'
   LIMIT 1;

  IF m_eo14288 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14288',
       'Strengthening and Unleashing America''s Law Enforcement To Pursue Criminals and Protect Innocent Citizens',
       'Strengthening and Unleashing America''s Law Enforcement To Pursue Cr...',
       'Signed 2025-04-28 and published at 90 FR 18765 on 2025-05-02. Directed support for state and local police, including training, pay and benefits, legal protections for officers, and enhanced sentences for crimes against officers.',
       NULL, TIMESTAMPTZ '2025-04-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14288", "frCitation": "90 FR 18765", "frDocumentNumber": "2025-07790"}'::jsonb)
    RETURNING id INTO m_eo14288;
    RAISE NOTICE 'created vr_measures Executive Order 14288 as id %', m_eo14288;
  END IF;

  IF m_eo14288 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_eo14288 AND issue_key = 'back_police') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_eo14288, 'back_police', 90, true, 'yea_supports',
         'Section 1 says the Administration will ''protect and defend law enforcement officers wrongly accused and abused by State or local officials; and surge resources to officers in need.'' Section 3 directs best practices to aggressively police communities, expanded training, increased pay and benefits, stronger legal protections, and enhanced sentences for crimes against law enforcement officers.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_eo14288, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-28T00:00:00Z', u,
       'Signed Executive Order 14288 on 2025-04-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_eo14288 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-05-02T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14288 document record, 90 FR 18765',
             us,
             'Signed April 28, 2025 and published May 2, 2025 at 90 FR 18765. The register''s record for this order carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This describes the order''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-05-02T00:00:00Z');
    END IF;
  END IF;

  -- ═══════════════════════════════════════════════════════════════════════════
  -- H. Executive Order 14296 — Keeping Promises to Veterans and Establishing a National Center for Warrior Independence
  -- ═══════════════════════════════════════════════════════════════════════════
  u  := 'https://www.federalregister.gov/documents/2025/05/14/2025-08683/keeping-promises-to-veterans-and-establishing-a-national-center-for-warrior-independence';
  us := 'https://www.federalregister.gov/documents/2025/05/14/2025-08683/keeping-promises-to-veterans-and-establishing-a-national-center-for-warrior-independence';

  SELECT id INTO m_eo14296
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14296'
   LIMIT 1;

  IF m_eo14296 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14296',
       'Keeping Promises to Veterans and Establishing a National Center for Warrior Independence',
       'Keeping Promises to Veterans and Establishing a National Center for...',
       'Signed 2025-05-09 and published at 90 FR 20369 on 2025-05-14. Directed a National Center for Warrior Independence for homeless veterans, housing vouchers, and steps to improve veterans'' care, benefits, and services.',
       NULL, TIMESTAMPTZ '2025-05-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14296", "frCitation": "90 FR 20369", "frDocumentNumber": "2025-08683"}'::jsonb)
    RETURNING id INTO m_eo14296;
    RAISE NOTICE 'created vr_measures Executive Order 14296 as id %', m_eo14296;
  END IF;

  IF m_eo14296 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_eo14296 AND issue_key = 'veterans') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_eo14296, 'veterans', 90, true, 'yea_supports',
         'Section 2 directs the Secretary of Veterans Affairs to designate a National Center for Warrior Independence on the West Los Angeles VA Campus where homeless veterans ''can seek and receive the care, benefits, and services to which they are entitled.'' Section 3 directs housing vouchers for homeless veterans, and section 5 directs steps to improve care, benefits, and services, including a plan to reduce appointment wait times.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_eo14296, 'trump', 'issued', true, TIMESTAMPTZ '2025-05-09T00:00:00Z', u,
       'Signed Executive Order 14296 on 2025-05-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_eo14296 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-05-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14296 document record, 90 FR 20369',
             us,
             'Signed May 9, 2025 and published May 14, 2025 at 90 FR 20369. The register''s record for this order carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This describes the order''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-05-14T00:00:00Z');
    END IF;
  END IF;
END $$;
