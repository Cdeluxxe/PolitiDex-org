-- ────────────────────────────────────────────────────────────────────────────
-- Lopsided House mapping, batch 1 (Dec 2026): five voted House measures that sat on no topic (data only)
-- ────────────────────────────────────────────────────────────────────────────
-- MERGE ORDER. This is migration 20270101001034. Main's highest is 001033 (deep-map batch 10, #1631, merged). A migration
-- that sorts before one already applied makes the Netlify preview fail; renumber this one if main moves past it.
--
-- WHAT IT ADDS. Five vr_measure_issues rows, one per measure, each is_primary = true because none of the five had any
-- topic row. No new keys, no votes, no measures, no roll calls, no positions. Every measure is already on file with its
-- House roll call, so those roll calls now also read on the new key. No scoring, threshold, ground-truth, Evidence Locker
-- or publish rule changes.
--
-- WHY THESE FIVE. Colt decided on Dec 13, 2026 that recorded lopsided roll calls count at full weight, so the near-
-- unanimity bar in db/vr-ingest-runbook.md (the "skip near-unanimous" paragraph, rules 10 and 11) no longer keeps a
-- voted bill off a topic. Cloture and motion-to-proceed votes (rule 8) and rule resolutions stay out. The list is every
-- on-file House measure with a recorded roll call and no topic row on main after 001033.
--
-- THE SOURCE. Direction is read off the House-passed (engrossed) text on GovInfo, cited by section; source_url is that
-- text. H.Amdt. 85 is read from the Congress.gov action line for the amendment (Part A No. 13 of House Report 119-255).
--   H.R. 915   econ_smallbiz     Supports  100  Sec. 2(a), (b)   House roll 226 (Jun 24, 2026)  414-4    37 roster members: 34 yea, 2 nay
--   H.R. 7401  gov_transparency  Supports   70  Sec. 2(a), (b)   House roll 225 (Jun 24, 2026)  415-0    37 roster members: 37 yea
--   H.R. 8823  gov_waste         Supports   70  Sec. 2(a), (b)   House roll 251 (Jul 20, 2026)  396-0    37 roster members: 35 yea
--   H.R. 1069  china_policy      Supports   80  Sec. 2(a)-(c)    House roll 313 (Dec 4, 2025)   247-164  109 roster members: 61 yea, 38 nay
--   H.Amdt. 85 lgbtq_rights      Opposes   100  amendment text   House roll 245 (Sep 10, 2025)  221-210  38 roster members on the roll
--
-- H.Amdt. 85 is a repeat. 20260724130000 filed the same row (lgbtq_rights, 100, primary, yea_opposes) from a VALUES list,
-- and db/vr-issue-seed.json and consistency.js already carry it, but the generated bill page for it shows no topic. The row
-- is guarded, so if production already has it this is a no-op and only the replayed record gains it.
--
-- NOT ADDED (each is skipped for the reason given in the PR): H.R. 1118 (no side), H.R. 5362 (a naming), H.R. 3106 (a
-- one-time exercise and report; no existing key fits), H.Amdt. 244 (no key fits), H.Amdt. 245 (points both ways on
-- privacy_rights), H.Amdt. 259 (no key fits), H.Res. 1398, H.Res. 1423 and H.Res. 1438 (rule resolutions), H.R. 3944 and
-- H.R. 4665 (vehicles; the House vote on file is on their amendments or none), S. 2403 (no vote on file).
--
-- CLOSE CALLS (each is also named in its own rationale): H.R. 7401 goes on gov_transparency, not econ_smallbiz, because it
-- sets an ethics step for SBA staff rather than helping small businesses; H.R. 1069 on china_policy is a stretch on the
-- key's chip; H.R. 8823 and H.R. 7401 are weighted 70 because each is a narrow or internal step.
--
-- GRADE IMPACT (information only). Roster member counts are those in the stored vote seeds (db/vr-house-seed-119-s2.json,
-- db/vr-federal-depth-vote-seed.json, the Clerk's roll 245). Each member with a yea or nay on a roll now reads on the new
-- key at the weight above; a non-vote is not counted. The size of each grade change was not computed (no database access
-- from the box).
--
-- Idempotent: a missing on-file measure raises a NOTICE and is skipped; an existing (measure_id, issue_key) pair is not
-- inserted twice.
-- pack-generation: derived — every inserted vr_measure_issues row moves mappingVersion() in netlify/lib/vr-pack.ts.

-- H.R. 915 · 119th · econ_smallbiz (Roll no. 226, Jun 24, 2026, 414-4)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 915'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'lopsided mapping: vr_measures H.R. 915 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'econ_smallbiz') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'econ_smallbiz', 100, true, 'yea_supports',
       'Engrossed text (Small Business Technological Advancement Act), Sec. 2(a): adds paragraph (38) to section 7(a) of the Small Business Act so the Small Business Administration may make loans that pay, in whole or in part, for business software or cloud computing services, including tools that use artificial intelligence, for running a business, payroll, sales and billing, and accounting. Sec. 2(b) says it does not allow 7(a) loans for research and development. A yea widens what small business loans can pay for, so it is scored Supports.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr915eh/html/BILLS-119hr915eh.htm');
  END IF;
END $$;

-- H.R. 7401 · 119th · gov_transparency (Roll no. 225, Jun 24, 2026, 415-0)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 7401'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'lopsided mapping: vr_measures H.R. 7401 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'gov_transparency', 70, true, 'yea_supports',
       'Engrossed text (Small Business Lending Fraud Prevention Act), Sec. 2(a)-(b): starting 270 days after enactment, a Small Business Administration employee who will personally and substantially take part in making, reviewing or approving a loan must first certify in writing to the Administrator that, to their knowledge, they have no conflict of interest barred by 18 U.S.C. 208 or 5 C.F.R. 2635.502, that they will report one they learn of to their supervisor and step away from the loan, and that they understand the conflict rules; the Administrator writes the rules within 180 days. A yea adds an ethics step for agency staff, so it is scored Supports. Weight 70: the certificate goes to the agency head, not to the public, and the bill sets rules for SBA staff, not for small businesses.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr7401eh/html/BILLS-119hr7401eh.htm');
  END IF;
END $$;

-- H.R. 8823 · 119th · gov_waste (Roll no. 251, Jul 20, 2026, 396-0)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 8823'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'lopsided mapping: vr_measures H.R. 8823 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_waste') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'gov_waste', 70, true, 'yea_supports',
       'Engrossed text (Putting Patients First by Strengthening Provider Accountability in FECA Act), Sec. 2(a): adds subsection (c) to 5 U.S.C. 8103 so the Secretary of Labor may suspend payments to a provider of services, appliances or supplies under the Federal Employees'' Compensation Act if the provider has been convicted of fraud against that program, against any federal health care benefit program, or against a similar state program; the Secretary writes the rules, and Sec. 2(b) applies it to payments made 180 days or more after enactment. A yea gives the government a way to stop paying providers convicted of fraud, so it is scored Supports. Weight 70: the power is a "may", not a "must".',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr8823eh/html/BILLS-119hr8823eh.htm');
  END IF;
END $$;

-- H.R. 1069 · 119th · china_policy (Roll no. 313, Dec 4, 2025, 247-164)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 1069'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'lopsided mapping: vr_measures H.R. 1069 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'china_policy') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'china_policy', 80, true, 'yea_supports',
       'Engrossed text (PROTECT Our Kids Act), Sec. 2(a)-(c): one year after enactment, no funds under an applicable program (General Education Provisions Act, sec. 400(c)(1)) may go to an elementary or secondary school that has a partnership with a cultural or language institute funded directly or indirectly by the government of the People''s Republic of China, including a Confucius Institute, that runs a Confucius Classroom, or that otherwise gets support from someone acting for that government; a school with an older contract can ask the Secretary for a waiver until the contract ends. A yea cuts off federal school money for ties to the Chinese government, so it is scored Supports. Weight 80, and a close call: the key''s chip names technology, land and investment, and this bill limits the Chinese government''s reach into schools.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr1069eh/html/BILLS-119hr1069eh.htm');
  END IF;
END $$;

-- H.Amdt. 85 · 119th · lgbtq_rights (Roll no. 245, Sep 10, 2025, 221-210)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.Amdt. 85'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'lopsided mapping: vr_measures H.Amdt. 85 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lgbtq_rights') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'lgbtq_rights', 100, true, 'yea_opposes',
       'Congress.gov purpose (amendment numbered 13 printed in Part A of House Report 119-255, to H.R. 3838): prohibits the provision of gender transition procedures, including surgery or medication, through the Exceptional Family Medical Program. A yea restricts transgender care for military families, so a yea Opposes. Agreed to 221-210. This row was first filed in 20260724130000; it is repeated here, guarded, so the record shows it on the amendment''s page.',
       'https://www.congress.gov/amendment/119th-congress/house-amendment/85');
  END IF;
END $$;

