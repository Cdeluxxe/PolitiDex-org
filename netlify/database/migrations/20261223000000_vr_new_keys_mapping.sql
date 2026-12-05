-- ────────────────────────────────────────────────────────────────────────────
-- Issue keys batches 1-3 (Dec 2026): vote rows for the new keys on measures already on file
-- ────────────────────────────────────────────────────────────────────────────
-- WHY. ISSUE_KEYS.md step 8: vr-mapping-catchup only offers bills with NO key mapping,
-- so a bill already mapped to an older or broader key will not pick up a new key by
-- itself. This file adds 34 rows so the new keys have recorded votes.
-- Same pattern as 20261222000000_vr_key_direction_splits.sql. Mirrors db/vr-issue-seed.json.
--
-- WEIGHT RULE (no new numbers). Every row copies the weight the same measure already
-- carries for a comparable reading (the row's rationale names which one):
--   100  the measure's whole text or stated purpose is the new key's subject (single-purpose
--        bills, amendments, CRA resolutions), or the weight of the row that reads the same text.
--   90/70/65/60/55/50  the weight of the existing row (often the new key's parent) that reads
--        the same title or section of that measure.
--   45   one section or division of a large measure, the weight its other one-section rows carry.
-- Every row is is_primary = false; no existing row, primary flag, position or weight changes.
-- Sources are govinfo public laws and bill texts, or senate.gov / congress.gov amendment pages; direction is read off the
-- operative text, and yea_opposes is used where a yea works against the key's position.
--
-- Idempotent: a missing measure raises a NOTICE and is skipped; an existing
-- (measure_id, issue_key) pair is not inserted twice.
-- pack-generation: derived — every inserted row moves mappingVersion() in netlify/lib/vr-pack.ts.

DO $$
DECLARE m_h_r_3746_118 integer;
BEGIN
  SELECT id INTO m_h_r_3746_118 FROM vr_measures
   WHERE chamber = 'house' AND congress = 118 AND number = 'H.R. 3746'
   ORDER BY id LIMIT 1;
  IF m_h_r_3746_118 IS NULL THEN
    RAISE NOTICE 'debt_ceiling: vr_measures H.R. 3746 (118th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_3746_118 AND issue_key = 'debt_ceiling') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_3746_118, 'debt_ceiling', 100, false, 'yea_supports',
       'The act''s enacted title is "To provide for a responsible increase to the debt ceiling" (Public Law 118-5), and Sec. 401 suspends the public debt limit. A yea votes to let the government keep paying bills it already owes. Only the limit is read here; the act''s spending caps are read on its other keys. Weighted 100 like the other rows that read a bill''s stated purpose, and not primary because the permitting title already holds that flag.',
       'https://www.govinfo.gov/content/pkg/PLAW-118publ5/html/PLAW-118publ5.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_815_118 integer;
BEGIN
  SELECT id INTO m_h_r_815_118 FROM vr_measures
   WHERE chamber = 'house' AND congress = 118 AND number = 'H.R. 815'
   ORDER BY id LIMIT 1;
  IF m_h_r_815_118 IS NULL THEN
    RAISE NOTICE 'tiktok_ban: vr_measures H.R. 815 (118th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_815_118 AND issue_key = 'tiktok_ban') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_815_118, 'tiktok_ban', 50, false, 'yea_supports',
       'The Protecting Americans from Foreign Adversary Controlled Applications Act is one division of Public Law 118-50 (Division H in the enacted text). It requires apps controlled by a foreign adversary to be sold or be barred from U.S. app stores and hosting. A yea votes for that package. Weighted 50, the same as this bill''s existing row for the same division on tech_balance, because other divisions ride with it.',
       'https://www.govinfo.gov/content/pkg/PLAW-118publ50/html/PLAW-118publ50.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_815_118 integer;
BEGIN
  SELECT id INTO m_h_r_815_118 FROM vr_measures
   WHERE chamber = 'house' AND congress = 118 AND number = 'H.R. 815'
   ORDER BY id LIMIT 1;
  IF m_h_r_815_118 IS NULL THEN
    RAISE NOTICE 'taiwan_support: vr_measures H.R. 815 (118th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_815_118 AND issue_key = 'taiwan_support') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_815_118, 'taiwan_support', 45, false, 'yea_supports',
       'Division C (Indo-Pacific Security Supplemental Appropriations) funds "to respond to the situation in Taiwan," including defense articles and services provided or notified for provision to Taiwan. A yea votes to send that support. Weighted 45, the same as the division-level row this bill carries for the fentanyl division, because Taiwan is one part of one division of the package.',
       'https://www.govinfo.gov/content/pkg/PLAW-118publ50/html/PLAW-118publ50.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_815_118 integer;
BEGIN
  SELECT id INTO m_h_r_815_118 FROM vr_measures
   WHERE chamber = 'house' AND congress = 118 AND number = 'H.R. 815'
   ORDER BY id LIMIT 1;
  IF m_h_r_815_118 IS NULL THEN
    RAISE NOTICE 'russia_sanctions: vr_measures H.R. 815 (118th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_815_118 AND issue_key = 'russia_sanctions') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_815_118, 'russia_sanctions', 45, false, 'yea_supports',
       'The Rebuilding Economic Prosperity and Opportunity for Ukrainians (REPO) Act division of Public Law 118-50 (Division F in the enacted text) directs the seizure of frozen Russian sovereign assets. A yea votes for that step against Russia''s government. Weighted 45, the same as the division-level row this bill carries for the fentanyl division, because it is one division of the package.',
       'https://www.govinfo.gov/content/pkg/PLAW-118publ50/html/PLAW-118publ50.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_22_119 integer;
BEGIN
  SELECT id INTO m_h_r_22_119 FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 22'
   ORDER BY id LIMIT 1;
  IF m_h_r_22_119 IS NULL THEN
    RAISE NOTICE 'proof_of_citizenship: vr_measures H.R. 22 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_22_119 AND issue_key = 'proof_of_citizenship') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_22_119, 'proof_of_citizenship', 100, false, 'yea_supports',
       'The Safeguard American Voter Eligibility (SAVE) Act requires documentary proof of U.S. citizenship before a state registers someone to vote in a federal election. That is the bill''s whole subject, so a yea is a vote to require it. Weighted 100, the weight this bill already carries for election_security.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr22eh/html/BILLS-119hr22eh.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_8281_118 integer;
BEGIN
  SELECT id INTO m_h_r_8281_118 FROM vr_measures
   WHERE chamber = 'house' AND congress = 118 AND number = 'H.R. 8281'
   ORDER BY id LIMIT 1;
  IF m_h_r_8281_118 IS NULL THEN
    RAISE NOTICE 'proof_of_citizenship: vr_measures H.R. 8281 (118th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_8281_118 AND issue_key = 'proof_of_citizenship') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_8281_118, 'proof_of_citizenship', 100, false, 'yea_supports',
       'The 118th Congress SAVE Act has the same operative text as H.R. 22 (119th): documentary proof of U.S. citizenship to register to vote in a federal election. A yea votes to require it. Weighted 100, the weight this bill already carries for election_security.',
       'https://www.govinfo.gov/content/pkg/BILLS-118hr8281eh/html/BILLS-118hr8281eh.htm');
  END IF;
END $$;

DO $$
DECLARE m_s_1383_119 integer;
BEGIN
  SELECT id INTO m_s_1383_119 FROM vr_measures
   WHERE chamber = 'senate' AND congress = 119 AND number = 'S. 1383'
   ORDER BY id LIMIT 1;
  IF m_s_1383_119 IS NULL THEN
    RAISE NOTICE 'proof_of_citizenship: vr_measures S. 1383 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_s_1383_119 AND issue_key = 'proof_of_citizenship') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_s_1383_119, 'proof_of_citizenship', 70, false, 'yea_supports',
       'The SAVE America Act text substituted into S. 1383 requires documentary proof of citizenship to register, and it also adds photo ID to cast a ballot and voter-list checks. Proof of citizenship is one of four parts, so a yea here is a yea on that part and on three others. Weighted 70, the weight the same subject carries on H.R. 22 (voter_id) and H.R. 8281 (voting_access) where it is only part of the fit.',
       'https://www.govinfo.gov/content/pkg/BILLS-119s1383eah/html/BILLS-119s1383eah.htm');
  END IF;
END $$;

DO $$
DECLARE m_s_amdt_5813_119 integer;
BEGIN
  SELECT id INTO m_s_amdt_5813_119 FROM vr_measures
   WHERE chamber = 'senate' AND congress = 119 AND number = 'S.Amdt. 5813'
   ORDER BY id LIMIT 1;
  IF m_s_amdt_5813_119 IS NULL THEN
    RAISE NOTICE 'daca_dreamers: vr_measures S.Amdt. 5813 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_s_amdt_5813_119 AND issue_key = 'daca_dreamers') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_s_amdt_5813_119, 'daca_dreamers', 100, false, 'yea_supports',
       'The Senate''s stated purpose for the amendment is "To make funds available for the timely adjudication of DACA renewal applications." A yea funds processing of DACA renewals. Single-purpose amendment, weighted 100 like its immigration_reform row. Rejected 47-52.',
       'https://www.senate.gov/legislative/LIS/roll_call_votes/vote1192/vote_119_2_00156.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_5408_119 integer;
BEGIN
  SELECT id INTO m_h_r_5408_119 FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 5408'
   ORDER BY id LIMIT 1;
  IF m_h_r_5408_119 IS NULL THEN
    RAISE NOTICE 'union_rights: vr_measures H.R. 5408 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_5408_119 AND issue_key = 'union_rights') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_5408_119, 'union_rights', 100, false, 'yea_supports',
       'The Faster Labor Contracts Act sets deadlines for first-contract bargaining after workers organize, with mediation and binding arbitration if talks stall. That is the whole bill, so a yea makes bargaining rights easier to use. Weighted 100, the weight its econ_workers row already carries.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr5408ih/html/BILLS-119hr5408ih.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_7757_119 integer;
BEGIN
  SELECT id INTO m_h_r_7757_119 FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 7757'
   ORDER BY id LIMIT 1;
  IF m_h_r_7757_119 IS NULL THEN
    RAISE NOTICE 'kids_online_safety: vr_measures H.R. 7757 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_7757_119 AND issue_key = 'kids_online_safety') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_7757_119, 'kids_online_safety', 100, false, 'yea_supports',
       'The Kids Internet and Digital Safety (KIDS) Act requires age-identification on sites with material harmful to minors, safer default settings for minors'' accounts, parent controls, and AI chatbot disclosure to minors. A yea imposes those duties. Weighted 100, the weight its tech_balance row already carries.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr7757ih/html/BILLS-119hr7757ih.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_j_res_88_119 integer;
BEGIN
  SELECT id INTO m_h_j_res_88_119 FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.J.Res. 88'
   ORDER BY id LIMIT 1;
  IF m_h_j_res_88_119 IS NULL THEN
    RAISE NOTICE 'ev_mandates: vr_measures H.J.Res. 88 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_j_res_88_119 AND issue_key = 'ev_mandates') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_j_res_88_119, 'ev_mandates', 100, false, 'yea_opposes',
       'The resolution disapproves the EPA rule granting California''s Advanced Clean Cars II waiver (90 Fed. Reg. 642), which requires a rising share of new cars sold to be zero-emission. A yea strikes that rule, so it is read against this key. Weighted 100, the weight its climate_action row already carries.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hjres88enr/html/BILLS-119hjres88enr.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_amdt_256_119 integer;
BEGIN
  SELECT id INTO m_h_amdt_256_119 FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.Amdt. 256'
   ORDER BY id LIMIT 1;
  IF m_h_amdt_256_119 IS NULL THEN
    RAISE NOTICE 'trans_athletes: vr_measures H.Amdt. 256 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_amdt_256_119 AND issue_key = 'trans_athletes') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_amdt_256_119, 'trans_athletes', 100, false, 'yea_opposes',
       'The Mace amendment to H.R. 8800 bars male participation in female sports at Department of Defense Education Activity schools, defined by sex. A yea limits transgender students'' participation, so it is read against this key. Single-subject amendment, weighted 100 like its lgbtq_rights row.',
       'https://www.congress.gov/amendment/119th-congress/house-amendment/256');
  END IF;
END $$;

DO $$
DECLARE m_h_amdt_87_119 integer;
BEGIN
  SELECT id INTO m_h_amdt_87_119 FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.Amdt. 87'
   ORDER BY id LIMIT 1;
  IF m_h_amdt_87_119 IS NULL THEN
    RAISE NOTICE 'trans_athletes: vr_measures H.Amdt. 87 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_amdt_87_119 AND issue_key = 'trans_athletes') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_amdt_87_119, 'trans_athletes', 100, false, 'yea_opposes',
       'The Mace-Tenney amendment to H.R. 3838 bars a male cadet or midshipman from athletic programs designated for females at the service academies, defined by reproductive biology. A yea limits transgender athletes'' participation, so it is read against this key. Single-subject amendment, weighted 100 like its lgbtq_rights row.',
       'https://www.govinfo.gov/content/pkg/CRPT-119hrpt255/html/CRPT-119hrpt255.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_1319_117 integer;
BEGIN
  SELECT id INTO m_h_r_1319_117 FROM vr_measures
   WHERE chamber = 'house' AND congress = 117 AND number = 'H.R. 1319'
   ORDER BY id LIMIT 1;
  IF m_h_r_1319_117 IS NULL THEN
    RAISE NOTICE 'aca_subsidies: vr_measures H.R. 1319 (117th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_1319_117 AND issue_key = 'aca_subsidies') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_1319_117, 'aca_subsidies', 60, false, 'yea_supports',
       'Sec. 9661 of Public Law 117-2 (American Rescue Plan) expands the Affordable Care Act premium tax credits for 2021 and 2022. A yea votes for the expanded credits. Weighted 60, the same as this bill''s existing row for the same subtitle on healthcare_costs.',
       'https://www.govinfo.gov/content/pkg/PLAW-117publ2/html/PLAW-117publ2.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_5376_117 integer;
BEGIN
  SELECT id INTO m_h_r_5376_117 FROM vr_measures
   WHERE chamber = 'house' AND congress = 117 AND number = 'H.R. 5376'
   ORDER BY id LIMIT 1;
  IF m_h_r_5376_117 IS NULL THEN
    RAISE NOTICE 'aca_subsidies: vr_measures H.R. 5376 (117th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_5376_117 AND issue_key = 'aca_subsidies') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_5376_117, 'aca_subsidies', 70, false, 'yea_supports',
       'Sec. 12001 of Public Law 117-169 (Inflation Reduction Act) extends the expanded premium tax credit through 2025. A yea votes to extend it. Weighted 70, the same as this bill''s existing row for the same section on healthcare_costs.',
       'https://www.govinfo.gov/content/pkg/PLAW-117publ169/html/PLAW-117publ169.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_1_119 integer;
BEGIN
  SELECT id INTO m_h_r_1_119 FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 1'
   ORDER BY id LIMIT 1;
  IF m_h_r_1_119 IS NULL THEN
    RAISE NOTICE 'medicaid: vr_measures H.R. 1 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_1_119 AND issue_key = 'medicaid') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_1_119, 'medicaid', 60, false, 'yea_opposes',
       'Title VII, Subtitle B, Chapter 1 of Public Law 119-21 cuts federal Medicaid spending and tightens Medicaid enrollment and eligibility. A yea enacts those changes, so it is read against protecting Medicaid. Weighted 60, the same as this bill''s existing row for the Medicaid title on healthcare.',
       'https://www.govinfo.gov/content/pkg/PLAW-119publ21/html/PLAW-119publ21.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_8404_117 integer;
BEGIN
  SELECT id INTO m_h_r_8404_117 FROM vr_measures
   WHERE chamber = 'house' AND congress = 117 AND number = 'H.R. 8404'
   ORDER BY id LIMIT 1;
  IF m_h_r_8404_117 IS NULL THEN
    RAISE NOTICE 'same_sex_marriage: vr_measures H.R. 8404 (117th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_8404_117 AND issue_key = 'same_sex_marriage') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_8404_117, 'same_sex_marriage', 100, false, 'yea_supports',
       'The Respect for Marriage Act (Public Law 117-228) repeals the federal definition of marriage as only between a man and a woman and requires states to recognize a marriage that was valid where it was performed. That is the whole act, so a yea votes to protect same-sex couples'' legal right to marry. Weighted 100, the weight its lgbtq_rights row already carries.',
       'https://www.govinfo.gov/content/pkg/PLAW-117publ228/html/PLAW-117publ228.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_3076_117 integer;
BEGIN
  SELECT id INTO m_h_r_3076_117 FROM vr_measures
   WHERE chamber = 'house' AND congress = 117 AND number = 'H.R. 3076'
   ORDER BY id LIMIT 1;
  IF m_h_r_3076_117 IS NULL THEN
    RAISE NOTICE 'postal_service: vr_measures H.R. 3076 (117th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_3076_117 AND issue_key = 'postal_service') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_3076_117, 'postal_service', 100, false, 'yea_supports',
       'The Postal Service Reform Act of 2022 (Public Law 117-108) is about the Postal Service as a whole: it ends the retiree health prefunding rule, moves retirees onto Medicare, and writes into law that delivery "shall occur at least six days a week" through an integrated delivery network. A yea votes to keep the Postal Service public and on a sounder footing. Weighted 100, the weight its gov_services row already carries.',
       'https://www.govinfo.gov/content/pkg/PLAW-117publ108/html/PLAW-117publ108.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_4346_117 integer;
BEGIN
  SELECT id INTO m_h_r_4346_117 FROM vr_measures
   WHERE chamber = 'house' AND congress = 117 AND number = 'H.R. 4346'
   ORDER BY id LIMIT 1;
  IF m_h_r_4346_117 IS NULL THEN
    RAISE NOTICE 'chips_manufacturing: vr_measures H.R. 4346 (117th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_4346_117 AND issue_key = 'chips_manufacturing') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_4346_117, 'chips_manufacturing', 100, false, 'yea_supports',
       'Division A, the CHIPS Act of 2022 (Public Law 117-167), funds semiconductor manufacturing incentives (Secs. 102 and 103) and creates an advanced manufacturing investment tax credit (Sec. 107). Those subsidies and credits are this key''s subject, so a yea votes for them. Weighted 100, the weight its tech_innovation row already carries.',
       'https://www.govinfo.gov/content/pkg/PLAW-117publ167/html/PLAW-117publ167.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_5376_117 integer;
BEGIN
  SELECT id INTO m_h_r_5376_117 FROM vr_measures
   WHERE chamber = 'house' AND congress = 117 AND number = 'H.R. 5376'
   ORDER BY id LIMIT 1;
  IF m_h_r_5376_117 IS NULL THEN
    RAISE NOTICE 'irs_funding: vr_measures H.R. 5376 (117th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_5376_117 AND issue_key = 'irs_funding') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_5376_117, 'irs_funding', 45, false, 'yea_supports',
       'Sec. 10301 of Public Law 117-169 (Inflation Reduction Act), "Enhancement of Internal Revenue Service Resources," appropriates new money for IRS enforcement, operations, business systems and taxpayer services. A yea votes to fund the IRS. Weighted 45, the same as this act''s national_debt row, which reads the same subtitle including the IRS money.',
       'https://www.govinfo.gov/content/pkg/PLAW-117publ169/html/PLAW-117publ169.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_5376_117 integer;
BEGIN
  SELECT id INTO m_h_r_5376_117 FROM vr_measures
   WHERE chamber = 'house' AND congress = 117 AND number = 'H.R. 5376'
   ORDER BY id LIMIT 1;
  IF m_h_r_5376_117 IS NULL THEN
    RAISE NOTICE 'insulin_costs: vr_measures H.R. 5376 (117th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_5376_117 AND issue_key = 'insulin_costs') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_5376_117, 'insulin_costs', 45, false, 'yea_supports',
       'Sec. 11406 of Public Law 117-169, "Appropriate cost-sharing for covered insulin products under Medicare Part D," caps what Medicare patients pay for insulin. A yea votes for that cap. Weighted 45 because it is one section of a large act, the weight this act''s other single-section rows carry (energy_production, national_debt).',
       'https://www.govinfo.gov/content/pkg/PLAW-117publ169/html/PLAW-117publ169.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_5376_117 integer;
BEGIN
  SELECT id INTO m_h_r_5376_117 FROM vr_measures
   WHERE chamber = 'house' AND congress = 117 AND number = 'H.R. 5376'
   ORDER BY id LIMIT 1;
  IF m_h_r_5376_117 IS NULL THEN
    RAISE NOTICE 'ev_mandates: vr_measures H.R. 5376 (117th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_5376_117 AND issue_key = 'ev_mandates') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_5376_117, 'ev_mandates', 45, false, 'yea_supports',
       'Sec. 13401 of Public Law 117-169, "Clean vehicle credit," extends and rewrites the tax credit for buying a new electric car or truck. This key covers tax credits that push new vehicles to be electric, so a yea supports it. Weighted 45 because it is one section of a large act, the weight this act''s other single-section rows carry.',
       'https://www.govinfo.gov/content/pkg/PLAW-117publ169/html/PLAW-117publ169.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_1319_117 integer;
BEGIN
  SELECT id INTO m_h_r_1319_117 FROM vr_measures
   WHERE chamber = 'house' AND congress = 117 AND number = 'H.R. 1319'
   ORDER BY id LIMIT 1;
  IF m_h_r_1319_117 IS NULL THEN
    RAISE NOTICE 'child_tax_credit: vr_measures H.R. 1319 (117th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_1319_117 AND issue_key = 'child_tax_credit') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_1319_117, 'child_tax_credit', 70, false, 'yea_supports',
       'Sec. 9611 of Public Law 117-2 (American Rescue Plan) raises the child tax credit for 2021 to $3,000 per child ($3,600 under age six) and makes it fully refundable, so families with low or no earnings get the full amount. A yea votes to expand it. Weighted 70, the same as this act''s cost_living row, which also reads the expanded credits.',
       'https://www.govinfo.gov/content/pkg/PLAW-117publ2/html/PLAW-117publ2.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_1319_117 integer;
BEGIN
  SELECT id INTO m_h_r_1319_117 FROM vr_measures
   WHERE chamber = 'house' AND congress = 117 AND number = 'H.R. 1319'
   ORDER BY id LIMIT 1;
  IF m_h_r_1319_117 IS NULL THEN
    RAISE NOTICE 'snap_benefits: vr_measures H.R. 1319 (117th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_1319_117 AND issue_key = 'snap_benefits') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_1319_117, 'snap_benefits', 45, false, 'yea_supports',
       'Sec. 1101 of Public Law 117-2 extends the temporary increase in SNAP benefits from June 30 to September 30, 2021, and adds money for SNAP administration. A yea votes to protect and extend SNAP benefits. Weighted 45, the weight this act''s other single-section rows carry (econ_workers).',
       'https://www.govinfo.gov/content/pkg/PLAW-117publ2/html/PLAW-117publ2.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_1_119 integer;
BEGIN
  SELECT id INTO m_h_r_1_119 FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 1'
   ORDER BY id LIMIT 1;
  IF m_h_r_1_119 IS NULL THEN
    RAISE NOTICE 'no_tax_on_tips: vr_measures H.R. 1 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_1_119 AND issue_key = 'no_tax_on_tips') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_1_119, 'no_tax_on_tips', 60, false, 'yea_supports',
       'Sec. 70201 of Public Law 119-21, "No tax on tips," creates a federal income tax deduction for qualified tips. A yea votes to exempt tips. Weighted 60, the same as this act''s tax_middle_class row, the parent key that reads the same tax title.',
       'https://www.govinfo.gov/content/pkg/PLAW-119publ21/html/PLAW-119publ21.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_1_119 integer;
BEGIN
  SELECT id INTO m_h_r_1_119 FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 1'
   ORDER BY id LIMIT 1;
  IF m_h_r_1_119 IS NULL THEN
    RAISE NOTICE 'snap_benefits: vr_measures H.R. 1 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_1_119 AND issue_key = 'snap_benefits') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_1_119, 'snap_benefits', 50, false, 'yea_opposes',
       'Title I, Subtitle A of Public Law 119-21 tightens SNAP work requirements (Sec. 10102), makes states pay a share of benefit costs (Sec. 10105) and raises the states'' share of administrative costs (Sec. 10106). A yea cuts back SNAP funding and eligibility, so it is read against this key. Weighted 50, the same as this act''s gov_services row (this key''s parent), which reads the same cuts.',
       'https://www.govinfo.gov/content/pkg/PLAW-119publ21/html/PLAW-119publ21.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_1_119 integer;
BEGIN
  SELECT id INTO m_h_r_1_119 FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 1'
   ORDER BY id LIMIT 1;
  IF m_h_r_1_119 IS NULL THEN
    RAISE NOTICE 'border_wall: vr_measures H.R. 1 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_1_119 AND issue_key = 'border_wall') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_1_119, 'border_wall', 55, false, 'yea_supports',
       'Sec. 90001 of Public Law 119-21, "Border infrastructure and wall system," appropriates money to build and finish barriers along the border. A yea votes to fund the wall. Weighted 55, the same as this act''s border_security row (this key''s parent).',
       'https://www.govinfo.gov/content/pkg/PLAW-119publ21/html/PLAW-119publ21.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_1_119 integer;
BEGIN
  SELECT id INTO m_h_r_1_119 FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 1'
   ORDER BY id LIMIT 1;
  IF m_h_r_1_119 IS NULL THEN
    RAISE NOTICE 'ev_mandates: vr_measures H.R. 1 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_1_119 AND issue_key = 'ev_mandates') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_1_119, 'ev_mandates', 55, false, 'yea_opposes',
       'Secs. 70501, 70502 and 70503 of Public Law 119-21 end the used, new and commercial clean vehicle tax credits. This key covers credits that push new vehicles to be electric, so a yea is read against it. Weighted 55, the same as this act''s climate_action row (this key''s parent), which reads the same credit terminations.',
       'https://www.govinfo.gov/content/pkg/PLAW-119publ21/html/PLAW-119publ21.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_28_119 integer;
BEGIN
  SELECT id INTO m_h_r_28_119 FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 28'
   ORDER BY id LIMIT 1;
  IF m_h_r_28_119 IS NULL THEN
    RAISE NOTICE 'trans_athletes: vr_measures H.R. 28 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_28_119 AND issue_key = 'trans_athletes') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_28_119, 'trans_athletes', 100, false, 'yea_opposes',
       'The Protection of Women and Girls in Sports Act of 2025 amends Title IX so that, in school athletics, "sex shall be recognized based solely on a person''s reproductive biology and genetics at birth." A yea bars transgender girls from girls'' teams, so it is read against this key. Weighted 100, the weight its lgbtq_rights row already carries.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr28eh/html/BILLS-119hr28eh.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_5214_119 integer;
BEGIN
  SELECT id INTO m_h_r_5214_119 FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 5214'
   ORDER BY id LIMIT 1;
  IF m_h_r_5214_119 IS NULL THEN
    RAISE NOTICE 'bail_reform: vr_measures H.R. 5214 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_5214_119 AND issue_key = 'bail_reform') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_5214_119, 'bail_reform', 90, false, 'yea_opposes',
       'The District of Columbia Cash Bail Reform Act of 2025 requires "mandatory cash bail for certain offenses" in D.C., along with mandatory pretrial detention for violent crimes. This key is ending or limiting cash bail, so a yea is read against it. Weighted 90, the same as this bill''s tough_on_crime row, which reads the same text.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr5214eh/html/BILLS-119hr5214eh.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_2056_119 integer;
BEGIN
  SELECT id INTO m_h_r_2056_119 FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 2056'
   ORDER BY id LIMIT 1;
  IF m_h_r_2056_119 IS NULL THEN
    RAISE NOTICE 'sanctuary_cities: vr_measures H.R. 2056 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_2056_119 AND issue_key = 'sanctuary_cities') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_2056_119, 'sanctuary_cities', 100, false, 'yea_supports',
       'The District of Columbia Federal Immigration Compliance Act of 2025, Sec. 2, "Prohibition on District of Columbia serving as sanctuary jurisdiction," bars D.C. from any policy that limits sharing immigration-status information or honoring federal detainer requests. That is the whole bill, so a yea votes to end sanctuary policies. Weighted 100 under the stated-purpose rule.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr2056eh/html/BILLS-119hr2056eh.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_2483_119 integer;
BEGIN
  SELECT id INTO m_h_r_2483_119 FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 2483'
   ORDER BY id LIMIT 1;
  IF m_h_r_2483_119 IS NULL THEN
    RAISE NOTICE 'opioid_crisis: vr_measures H.R. 2483 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_2483_119 AND issue_key = 'opioid_crisis') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_2483_119, 'opioid_crisis', 100, false, 'yea_supports',
       'The SUPPORT for Patients and Communities Reauthorization Act of 2025 renews federal opioid programs: overdose prevention (Sec. 103), state and tribal opioid response grants (Sec. 113), access to addiction treatment (Secs. 202, 207) and overdose-reversal drugs in HHS grants (Sec. 210). A yea funds treatment and prevention. Weighted 100, the weight its health_mental row already carries.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr2483eh/html/BILLS-119hr2483eh.htm');
  END IF;
END $$;

DO $$
DECLARE m_s_2938_117 integer;
BEGIN
  SELECT id INTO m_s_2938_117 FROM vr_measures
   WHERE chamber = 'senate' AND congress = 117 AND number = 'S. 2938'
   ORDER BY id LIMIT 1;
  IF m_s_2938_117 IS NULL THEN
    RAISE NOTICE 'school_safety: vr_measures S. 2938 (117th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_s_2938_117 AND issue_key = 'school_safety') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_s_2938_117, 'school_safety', 45, false, 'yea_supports',
       'The Bipartisan Safer Communities Act (Public Law 117-159) includes the Luke and Alex School Safety Act of 2022 (a federal clearinghouse of school safety practices) and funds school-based mental health and safer-school programs. A yea votes to fund school safety. Weighted 45, the same as this act''s public_schools row, which reads the same school funding.',
       'https://www.govinfo.gov/content/pkg/PLAW-117publ159/html/PLAW-117publ159.htm');
  END IF;
END $$;

DO $$
DECLARE m_h_r_4_119 integer;
BEGIN
  SELECT id INTO m_h_r_4_119 FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 4'
   ORDER BY id LIMIT 1;
  IF m_h_r_4_119 IS NULL THEN
    RAISE NOTICE 'usaid_foreign_aid: vr_measures H.R. 4 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_h_r_4_119 AND issue_key = 'usaid_foreign_aid') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_h_r_4_119, 'usaid_foreign_aid', 65, false, 'yea_supports',
       'The Rescissions Act of 2025 (Public Law 119-28) cancels foreign aid money, including USAID operating expenses, $2.5 billion of Development Assistance and $500 million of Global Health Programs. This key is closing or cutting back USAID and foreign aid, so a yea supports it. Weighted 65, the same as this act''s america_first_fp row (this key''s parent).',
       'https://www.govinfo.gov/content/pkg/PLAW-119publ28/html/PLAW-119publ28.htm');
  END IF;
END $$;
