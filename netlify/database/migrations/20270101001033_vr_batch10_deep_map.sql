-- ────────────────────────────────────────────────────────────────────────────
-- Big-bill deep mapping, batch 10 (Dec 2026): H.R. 6703, H.R. 2483, S. 1582 (all 119th)
-- ────────────────────────────────────────────────────────────────────────────
-- MERGE ORDER. This is migration 20270101001033, the number assigned to batch 10. Main's highest is 001031.
-- 001032 is held by data center batch 4; a migration that sorts before one already applied fails the deploy,
-- so this file must merge after 001032.
--
-- WHAT IT ADDS (official texts on GovInfo: BILLS-119hr6703eh, the House-passed text of roll 349 (216-211);
-- BILLS-119hr2483enr, the enacted text of House roll 151 (366-57), which the Senate passed unchanged;
-- BILLS-119s1582enr, the enacted GENIUS Act, Senate roll 318 (68-30) and House roll 200 (308-122)):
--   1. vr_measure_provisions rows naming the section each topic rests on, each with a provision weight level
--      (0 neutral, 1 minor, 2 standard, 4 major) and a one-line reason.
--   2. vr_measure_issues rows (is_primary = false, weight 20).
--   H.R. 6703 -> pro_life was mapped in 20260721160000 and then dropped by 20260906000000 because nothing in the
--   record then showed the abortion limit. Sec. 202 of the House-passed text shows it, so the row is added back
--   with that section cited.
--   No new issue keys. No rows on no-pole or *_balance keys. No votes, measures or positions. Close calls are
--   NOT in this file; they are listed in the PR for the owner.
--
-- Idempotent: no matching measure raises a NOTICE; an existing (measure_id, issue_key) is not inserted twice;
-- each provision is guarded by NOT EXISTS on its label.
-- pack-generation: derived — every inserted vr_measure_issues row moves mappingVersion() in
--   netlify/lib/vr-pack.ts.

-- H.R. 6703 · 119th · H.R. 6703 (Lower Health Care Premiums for All Americans Act; GovInfo BILLS-119hr6703eh)
DO $$
DECLARE m record; n integer := 0;
BEGIN
  FOR m IN SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 6703' AND measure_type = 'bill' ORDER BY id LOOP
    n := n + 1;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m.id AND label = 'Cost-sharing reduction money barred from plans that cover abortion') THEN
      INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order, weight_level, weight_reason)
      VALUES (m.id, 'Cost-sharing reduction money barred from plans that cover abortion', 'Sec. 202: Sec. 202 adds a subsection (h) to section 1402 of the Affordable Care Act that appropriates the money for cost-sharing reduction payments for plan years beginning on or after January 1, 2027, and says that money may not be used for payments for a qualified health plan that covers abortion, unless the plan covers abortion only if necessary to save the life of the mother or if the pregnancy is a result of an act of rape or incest.', 'pro_life', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6703eh/html/BILLS-119hr6703eh.htm', 300, 2, 'A new limit on abortion coverage tied to a new federal payment, but one section inside a bill about health coverage.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m.id AND issue_key = 'pro_life') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES (m.id, 'pro_life', 20, false, 'yea_supports', 'Sec. 202. Sec. 202 adds a subsection (h) to section 1402 of the Affordable Care Act that appropriates the money for cost-sharing reduction payments for plan years beginning on or after January 1, 2027, and says that money may not be used for payments for a qualified health plan that covers abortion, unless the plan covers abortion only if necessary to save the life of the mother or if the pregnancy is a result of an act of rape or incest. This is the text the House passed 216-211 (engrossed in House). Batch 10 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6703eh/html/BILLS-119hr6703eh.htm');
    END IF;
  END LOOP;
  IF n = 0 THEN
    RAISE NOTICE 'batch 10: vr_measures H.R. 6703 (119th) not on file; skipped';
  END IF;
END $$;

-- H.R. 2483 · 119th · H.R. 2483 (SUPPORT for Patients and Communities Reauthorization Act; GovInfo BILLS-119hr2483enr)
DO $$
DECLARE m record; n integer := 0;
BEGIN
  FOR m IN SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 2483' AND measure_type = 'bill' ORDER BY id LOOP
    n := n + 1;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m.id AND label = 'Protect the 988 suicide lifeline from cyber incidents') THEN
      INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order, weight_level, weight_reason)
      VALUES (m.id, 'Protect the 988 suicide lifeline from cyber incidents', 'Sec. 108: Sec. 108 adds to the duties of the National Suicide Prevention Lifeline program the duty of taking such steps as may be necessary to ensure the suicide prevention hotline is protected from cybersecurity incidents and eliminates known cybersecurity vulnerabilities; it requires the program''s network administrator and local and regional crisis centers to report cybersecurity vulnerabilities and incidents, and it has the Comptroller General study the cybersecurity risks of the 9-8-8 lifeline and report to Congress.', 'cybersecurity', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2483enr/html/BILLS-119hr2483enr.htm', 300, 1, 'Cyber protection and reporting for one hotline program; a small part of a health bill.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m.id AND issue_key = 'cybersecurity') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES (m.id, 'cybersecurity', 20, false, 'yea_supports', 'Sec. 108. Sec. 108 adds to the duties of the National Suicide Prevention Lifeline program the duty of taking such steps as may be necessary to ensure the suicide prevention hotline is protected from cybersecurity incidents and eliminates known cybersecurity vulnerabilities; it requires the program''s network administrator and local and regional crisis centers to report cybersecurity vulnerabilities and incidents, and it has the Comptroller General study the cybersecurity risks of the 9-8-8 lifeline and report to Congress. This is the enacted text (enrolled, P.L. 119-44), the same as the text the House passed 366-57. Batch 10 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2483enr/html/BILLS-119hr2483enr.htm');
    END IF;
  END LOOP;
  IF n = 0 THEN
    RAISE NOTICE 'batch 10: vr_measures H.R. 2483 (119th) not on file; skipped';
  END IF;
END $$;

-- S. 1582 · 119th · S. 1582 (GENIUS Act; GovInfo BILLS-119s1582enr)
DO $$
DECLARE m record; n integer := 0;
BEGIN
  FOR m IN SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 1582' AND measure_type = 'bill' ORDER BY id LOOP
    n := n + 1;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m.id AND label = 'Lighter bank rules for stablecoin reserves and custody') THEN
      INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order, weight_level, weight_reason)
      VALUES (m.id, 'Lighter bank rules for stablecoin reserves and custody', 'Secs. 4(g), 16(c): Sec. 4(g) says a federal savings association that holds stablecoin reserves meeting section 4(a)(1) is not required to meet the qualified thrift lender test with respect to those reserve assets, and Sec. 16(c) bars federal banking agencies, the credit union regulator and the SEC from requiring a bank, credit union or trust company to list digital assets it holds in custody but does not own, including payment stablecoins, as a liability, or to hold regulatory capital against those assets, except as needed to cover operational risks.', 'financial_regulation', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119s1582enr/html/BILLS-119s1582enr.htm', 300, 2, 'Eases two bank rules, but only for stablecoin reserves and custody, inside a bill that sets up a new licensing regime.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m.id AND issue_key = 'financial_regulation') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES (m.id, 'financial_regulation', 20, false, 'yea_supports', 'Secs. 4(g), 16(c). Sec. 4(g) says a federal savings association that holds stablecoin reserves meeting section 4(a)(1) is not required to meet the qualified thrift lender test with respect to those reserve assets, and Sec. 16(c) bars federal banking agencies, the credit union regulator and the SEC from requiring a bank, credit union or trust company to list digital assets it holds in custody but does not own, including payment stablecoins, as a liability, or to hold regulatory capital against those assets, except as needed to cover operational risks. A yea eases bank rules, so it is scored Supports, the same direction as H.R. 6955. This is the enacted text (enrolled, P.L. 119-27). Batch 10 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1582enr/html/BILLS-119s1582enr.htm');
    END IF;
  END LOOP;
  IF n = 0 THEN
    RAISE NOTICE 'batch 10: vr_measures S. 1582 (119th) not on file; skipped';
  END IF;
END $$;
