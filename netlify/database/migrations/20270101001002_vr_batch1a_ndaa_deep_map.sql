-- ────────────────────────────────────────────────────────────────────────────
-- Big-bill deep mapping, batch 1A (Dec 2026): H.R. 8800 and S. 2296, section by section
-- ────────────────────────────────────────────────────────────────────────────
-- Owner OK: Dec 9, 2026 (three new keys, one migration for the batch).
--
-- WHAT IT ADDS.
--   1. Three new keys in dd_issue_keys: military_pay_families, nuclear_weapons, military_cyber_ai.
--   2. vr_measure_provisions rows (preview only; per-provision scoring is not live) naming the
--      section each topic rests on, for H.R. 8800 (119th, as passed by the House on July 22, 2026,
--      216-212, rolls 277 and 278; GovInfo BILLS-119hr8800eh) and S. 2296 (119th, as passed by the
--      Senate on October 10, 2025, 77-20; GovInfo BILLS-119s2296es).
--   3. vr_measure_issues rows (is_primary = false) for the defense and foreign-policy topics whose
--      direction is clear. These ARE read by live scoring: one point per bill per topic.
--   Rule (owner, Dec 9, 2026): a clear supports or opposes side plus a cited section is scored. Only
--   incidental mentions with no clear side are tag-only (db/bill-topic-tags.json): H.R. 8800 Sec. 1252
--   (a report on Russia and Ukraine, ukraine_policy). H.R. 8800 Div. E (SAVE America Act: proof of
--   citizenship and photo ID) and the Secs. 709, 579B, 1099E and 1115 riders are scored.
--
-- H.R. 8800 rows describe the House-passed text. The Dec. 8, 2026 House-Senate final deal moves as
-- H.R. 11244 and drops Sec. 219; that bill is not touched here.
-- Funding tables (Div. D) get no rows. H.R. 3838 and S. 1071 are not touched (see 000902).
--
-- Weight: 20 on every new row, the lowest weight the two bills' existing secondary rows use.
-- Weight is not read by live scoring.
--
-- Idempotent: a missing measure raises a NOTICE and is skipped; an existing (measure_id,
-- issue_key) pair is not inserted twice; each provision is guarded by NOT EXISTS on its label.
-- pack-generation: derived — every inserted vr_measure_issues row moves mappingVersion() in
--   netlify/lib/vr-pack.ts.

INSERT INTO "dd_issue_keys" ("issue_key") VALUES ('military_pay_families'), ('nuclear_weapons'), ('military_cyber_ai')
ON CONFLICT ("issue_key") DO NOTHING;

-- H.R. 8800 · 119th · H.R. 8800 as passed by the House on July 22, 2026 (216-212)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 8800'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 1A: vr_measures H.R. 8800 (119th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Israel defense cooperation') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Israel defense cooperation', 'Div. A, Sec. 219; Title XII, Subtitle C (Secs. 1221-1223): Sec. 219 sets up a U.S.-Israel Defense Technology Cooperation Initiative. Secs. 1221-1223 extend the war reserve stockpile for Israel and joint anti-tunnel and counter-drone work. (Sec. 219 is not in the Dec. 8 final deal, H.R. 11244.)', 'israel_support', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm', 10);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Military pay, allowances and leave') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Military pay, allowances and leave', 'Div. A, Title VI, Subtitles A-D (Secs. 601-632): Sec. 603 gives a one-time increase to special and incentive pays and adjusts them each year after. Secs. 611-614 change the basic needs allowance, the housing allowance and the cost-of-living allowance. Subtitle C changes leave, and Sec. 632 raises the death gratuity.', 'military_pay_families', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm', 20);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'military_pay_families') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'military_pay_families', 20, false, 'yea_supports', 'Div. A, Title VI, Subtitles A-D (Secs. 601-632). Sec. 603 gives a one-time increase to special and incentive pays and adjusts them each year after. Secs. 611-614 change the basic needs allowance, the housing allowance and the cost-of-living allowance. Subtitle C changes leave, and Sec. 632 raises the death gratuity. A yea enacts it. Batch 1A section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Military child care') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Military child care', 'Div. A, Title V, Subtitle H (Secs. 572-579E): Sec. 572 sets up grants to add infant and toddler child care in high-cost areas. Secs. 573-574 widen in-home child care help, including au pairs, and Sec. 579E supports more early child care options for military families.', 'child_care', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm', 30);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'child_care') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'child_care', 20, false, 'yea_supports', 'Div. A, Title V, Subtitle H (Secs. 572-579E). Sec. 572 sets up grants to add infant and toddler child care in high-cost areas. Secs. 573-574 widen in-home child care help, including au pairs, and Sec. 579E supports more early child care options for military families. A yea enacts it. Batch 1A section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Merit-only military personnel actions') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Merit-only military personnel actions', 'Div. A, Sec. 514: Sec. 514 requires military personnel actions such as promotions and command selection to be based only on merit, fitness and performance, and bars considering race, ethnicity or national origin.', 'end_dei', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm', 40);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'end_dei') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'end_dei', 20, false, 'yea_supports', 'Div. A, Sec. 514. Sec. 514 requires military personnel actions such as promotions and command selection to be based only on merit, fitness and performance, and bars considering race, ethnicity or national origin. A yea enacts it. Batch 1A section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Military Chaplains Modernization Act') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Military Chaplains Modernization Act', 'Div. A, Title V, Subtitle K (Secs. 599-599F): Subtitle K writes the duties and protections of Army, Navy and Air Force chaplains into law, including their right to serve by their faith.', 'religious_liberty', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm', 50);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'religious_liberty') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'religious_liberty', 20, false, 'yea_supports', 'Div. A, Title V, Subtitle K (Secs. 599-599F). Subtitle K writes the duties and protections of Army, Navy and Air Force chaplains into law, including their right to serve by their faith. A yea enacts it. Batch 1A section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Taiwan security cooperation') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Taiwan security cooperation', 'Div. A, Secs. 1246, 1249B-1249D: Sec. 1246 makes up to $1,000,000,000 available in fiscal year 2027 for the Taiwan Security Cooperation Initiative. Secs. 1249B-1249D set up a defense industry partnership and joint research with Taiwan and a plan for Taiwan to join the RIMPAC exercise.', 'taiwan_support', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm', 60);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'taiwan_support') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'taiwan_support', 20, false, 'yea_supports', 'Div. A, Secs. 1246, 1249B-1249D. Sec. 1246 makes up to $1,000,000,000 available in fiscal year 2027 for the Taiwan Security Cooperation Initiative. Secs. 1249B-1249D set up a defense industry partnership and joint research with Taiwan and a plan for Taiwan to join the RIMPAC exercise. A yea enacts it. Batch 1A section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Limits on Chinese military companies and goods') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Limits on Chinese military companies and goods', 'Div. A, Secs. 644, 1243-1245, 1812, 1814, 1848: Secs. 1243-1244 extend and widen public reporting of Chinese military companies in the U.S. Secs. 1812, 1814 and 1848 bar or exclude Chinese military company products, Chinese-made optical fiber and certain Chinese chips, and Sec. 644 bars Chinese seafood in commissaries.', 'china_policy', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm', 70);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'china_policy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'china_policy', 20, false, 'yea_supports', 'Div. A, Secs. 644, 1243-1245, 1812, 1814, 1848. Secs. 1243-1244 extend and widen public reporting of Chinese military companies in the U.S. Secs. 1812, 1814 and 1848 bar or exclude Chinese military company products, Chinese-made optical fiber and certain Chinese chips, and Sec. 644 bars Chinese seafood in commissaries. A yea enacts it. Batch 1A section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Military support at the southwest border') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Military support at the southwest border', 'Div. A, Secs. 1099A, 1089R: Sec. 1099A makes Defense Department support to civil authorities at the southwest border a named operation, to plan, budget and report on it as one effort. Sec. 1089R requires a plan for domain awareness at the southern land border.', 'border_security', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm', 80);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'border_security') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'border_security', 20, false, 'yea_supports', 'Div. A, Secs. 1099A, 1089R. Sec. 1099A makes Defense Department support to civil authorities at the southwest border a named operation, to plan, budget and report on it as one effort. Sec. 1089R requires a plan for domain awareness at the southern land border. A yea enacts it. Batch 1A section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Defense network security and the Cybersecurity Act') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Defense network security and the Cybersecurity Act', 'Div. A, Title XV, Subtitle A (Secs. 1501-1511); Sec. 1706: Title XV, Subtitle A covers defense cybersecurity, including incident reporting for critical contractors (Sec. 1508). Sec. 1706 reauthorizes the Cybersecurity Act of 2015, the law on sharing cyber threat information.', 'cybersecurity', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm', 90);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cybersecurity') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'cybersecurity', 20, false, 'yea_supports', 'Div. A, Title XV, Subtitle A (Secs. 1501-1511); Sec. 1706. Title XV, Subtitle A covers defense cybersecurity, including incident reporting for critical contractors (Sec. 1508). Sec. 1706 reauthorizes the Cybersecurity Act of 2015, the law on sharing cyber threat information. A yea enacts it. Batch 1A section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Military AI adoption') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Military AI adoption', 'Div. A, Title XV, Subtitle B (Secs. 1521-1526); Secs. 240, 242, 258: Sec. 1523 sets up a framework to deploy AI models on Defense Department platforms within 30 days, and Sec. 1524 updates policy on autonomous and AI-enabled systems. Secs. 240, 242 and 258 cover joint AI research, a secure AI data center demonstration and an AI adoption strategy.', 'military_cyber_ai', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm', 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'military_cyber_ai') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'military_cyber_ai', 20, false, 'yea_supports', 'Div. A, Title XV, Subtitle B (Secs. 1521-1526); Secs. 240, 242, 258. Sec. 1523 sets up a framework to deploy AI models on Defense Department platforms within 30 days, and Sec. 1524 updates policy on autonomous and AI-enabled systems. Secs. 240, 242 and 258 cover joint AI research, a secure AI data center demonstration and an AI adoption strategy. A yea enacts it. Batch 1A section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Nuclear forces and the NNSA') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Nuclear forces and the NNSA', 'Div. A, Title XVI, Subtitle C (Secs. 1631-1640); Div. C, Sec. 3101: Title XVI, Subtitle C covers nuclear forces, including a plan for the stockpile and delivery systems (Sec. 1633). Sec. 3101 authorizes funds for the National Nuclear Security Administration, including a new plutonium building at Los Alamos.', 'nuclear_weapons', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm', 110);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'nuclear_weapons') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'nuclear_weapons', 20, false, 'yea_supports', 'Div. A, Title XVI, Subtitle C (Secs. 1631-1640); Div. C, Sec. 3101. Title XVI, Subtitle C covers nuclear forces, including a plan for the stockpile and delivery systems (Sec. 1633). Sec. 3101 authorizes funds for the National Nuclear Security Administration, including a new plutonium building at Los Alamos. A yea enacts it. Batch 1A section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'SAVE America Act: proof of citizenship to register') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'SAVE America Act: proof of citizenship to register', 'Div. E, Sec. 4802 (SAVE America Act): Sec. 4802 requires documentary proof of U.S. citizenship, such as a passport or REAL ID that shows citizenship, to register to vote in federal elections.', 'proof_of_citizenship', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm', 120);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'proof_of_citizenship') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'proof_of_citizenship', 20, false, 'yea_supports', 'Div. E, Sec. 4802 (SAVE America Act). Sec. 4802 requires documentary proof of U.S. citizenship, such as a passport or REAL ID that shows citizenship, to register to vote in federal elections. A yea enacts it. Batch 1A section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'SAVE America Act: photo ID to vote') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'SAVE America Act: photo ID to vote', 'Div. E, Sec. 4803 (SAVE America Act): Sec. 4803 requires voters to show photo identification to vote in federal elections.', 'voter_id', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm', 130);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'voter_id') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'voter_id', 20, false, 'yea_supports', 'Div. E, Sec. 4803 (SAVE America Act). Sec. 4803 requires voters to show photo identification to vote in federal elections. A yea enacts it. Batch 1A section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'TRICARE gender care ban and DODEA sports rule') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'TRICARE gender care ban and DODEA sports rule', 'Div. A, Secs. 709, 579B: Sec. 709 bars TRICARE from covering gender-related medical treatment. Sec. 579B bars male participation in female sports at Defense Department schools.', 'lgbtq_rights', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm', 140);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lgbtq_rights') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lgbtq_rights', 20, false, 'yea_opposes', 'Div. A, Secs. 709, 579B. Sec. 709 bars TRICARE from covering gender-related medical treatment. Sec. 579B bars male participation in female sports at Defense Department schools. A yea enacts it. Batch 1A section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'DODEA school sports by sex') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'DODEA school sports by sex', 'Div. A, Sec. 579B: Sec. 579B bars male participation in female sports at Department of Defense Education Activity schools.', 'trans_athletes', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm', 150);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'trans_athletes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'trans_athletes', 20, false, 'yea_opposes', 'Div. A, Sec. 579B. Sec. 579B bars male participation in female sports at Department of Defense Education Activity schools. A yea enacts it. Batch 1A section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Carrying firearms on military installations') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Carrying firearms on military installations', 'Div. A, Sec. 1099E: Sec. 1099E lets members of the Armed Forces and Defense Department civilians assigned to a military installation, reserve center or recruiting center carry a firearm there if the designated commander permits it, and says the commander may deny a request only for objective, individual reasons.', 'gun_rights', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm', 160);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gun_rights') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gun_rights', 20, false, 'yea_supports', 'Div. A, Sec. 1099E. Sec. 1099E lets members of the Armed Forces and Defense Department civilians assigned to a military installation, reserve center or recruiting center carry a firearm there if the designated commander permits it, and says the commander may deny a request only for objective, individual reasons. A yea enacts it. Batch 1A section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Collective bargaining for defense civilians') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Collective bargaining for defense civilians', 'Div. A, Sec. 1115: Sec. 1115 bars fiscal year 2027 defense funds from being used to carry out Executive Order 14251, which removed many federal workers from union bargaining programs.', 'union_rights', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm', 170);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'union_rights') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'union_rights', 20, false, 'yea_supports', 'Div. A, Sec. 1115. Sec. 1115 bars fiscal year 2027 defense funds from being used to carry out Executive Order 14251, which removed many federal workers from union bargaining programs. A yea enacts it. Batch 1A section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm');
  END IF;
END $$;

-- S. 2296 · 119th · S. 2296 as passed by the Senate on October 10, 2025 (77-20)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'senate' AND congress = 119 AND number = 'S. 2296'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 1A: vr_measures S. 2296 (119th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Ukraine Security Assistance Initiative') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Ukraine Security Assistance Initiative', 'Div. A, Secs. 1223, 1226-1228: Sec. 1223 extends and changes the Ukraine Security Assistance Initiative, letting its funds carry across fiscal years. Secs. 1226-1228 cover USAI equipment, a policy statement on the initiative and intelligence support for Ukraine.', 'ukraine_aid', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119s2296es/html/BILLS-119s2296es.htm', 10);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'ukraine_aid') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'ukraine_aid', 20, false, 'yea_supports', 'Div. A, Secs. 1223, 1226-1228. Sec. 1223 extends and changes the Ukraine Security Assistance Initiative, letting its funds carry across fiscal years. Secs. 1226-1228 cover USAI equipment, a policy statement on the initiative and intelligence support for Ukraine. A yea enacts it. Batch 1A section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2296es/html/BILLS-119s2296es.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Ukraine and Russia matters') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Ukraine and Russia matters', 'Div. A, Title XII, Subtitle C (Secs. 1221-1230): Subtitle C extends the ban on funds that would recognize Russian control of Ukrainian territory (Sec. 1221), extends USAI (Sec. 1223) and plans weapons depot maintenance for Ukraine (Sec. 1224).', 'ukraine_policy', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119s2296es/html/BILLS-119s2296es.htm', 20);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'ukraine_policy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'ukraine_policy', 20, false, 'yea_supports', 'Div. A, Title XII, Subtitle C (Secs. 1221-1230). Subtitle C extends the ban on funds that would recognize Russian control of Ukrainian territory (Sec. 1221), extends USAI (Sec. 1223) and plans weapons depot maintenance for Ukraine (Sec. 1224). A yea enacts it. Batch 1A section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2296es/html/BILLS-119s2296es.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Taiwan security cooperation') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Taiwan security cooperation', 'Div. A, Secs. 1236-1238, 1242-1243: Sec. 1236 widens the Taiwan Security Cooperation Initiative, Sec. 1237 sets up a joint drone and counter-drone program with Taiwan, and Secs. 1242-1243 cover a defense industry partnership and inviting Taiwan to RIMPAC.', 'taiwan_support', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119s2296es/html/BILLS-119s2296es.htm', 30);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'taiwan_support') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'taiwan_support', 20, false, 'yea_supports', 'Div. A, Secs. 1236-1238, 1242-1243. Sec. 1236 widens the Taiwan Security Cooperation Initiative, Sec. 1237 sets up a joint drone and counter-drone program with Taiwan, and Secs. 1242-1243 cover a defense industry partnership and inviting Taiwan to RIMPAC. A yea enacts it. Batch 1A section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2296es/html/BILLS-119s2296es.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'FIGHT China Act') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'FIGHT China Act', 'Div. A, Title XVII (FIGHT China Act, Secs. 1701-1741): Title XVII lets the President sanction covered Chinese military-linked companies (Sec. 1711), requires notice of or bars certain U.S. investments in Chinese national security technology (Sec. 1721), and sets rules for a list of Chinese military companies (Sec. 1731).', 'china_policy', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119s2296es/html/BILLS-119s2296es.htm', 40);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'china_policy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'china_policy', 20, false, 'yea_supports', 'Div. A, Title XVII (FIGHT China Act, Secs. 1701-1741). Title XVII lets the President sanction covered Chinese military-linked companies (Sec. 1711), requires notice of or bars certain U.S. investments in Chinese national security technology (Sec. 1721), and sets rules for a list of Chinese military companies (Sec. 1731). A yea enacts it. Batch 1A section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2296es/html/BILLS-119s2296es.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Nuclear forces and the NNSA') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Nuclear forces and the NNSA', 'Div. A, Title XV, Subtitle B (Secs. 1511-1521); Div. C, Sec. 3101: Sec. 1511 requires the Sentinel intercontinental ballistic missile to reach initial operational capability by September 30, 2033. Sec. 1517 changes the timeline for a nuclear-armed sea-launched cruise missile, and Sec. 3101 authorizes funds for the National Nuclear Security Administration.', 'nuclear_weapons', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119s2296es/html/BILLS-119s2296es.htm', 50);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'nuclear_weapons') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'nuclear_weapons', 20, false, 'yea_supports', 'Div. A, Title XV, Subtitle B (Secs. 1511-1521); Div. C, Sec. 3101. Sec. 1511 requires the Sentinel intercontinental ballistic missile to reach initial operational capability by September 30, 2033. Sec. 1517 changes the timeline for a nuclear-armed sea-launched cruise missile, and Sec. 3101 authorizes funds for the National Nuclear Security Administration. A yea enacts it. Batch 1A section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2296es/html/BILLS-119s2296es.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Cyber Command and military AI') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Cyber Command and military AI', 'Div. A, Title XVI, Subtitles A and C (Secs. 1601-1610D, 1621-1628): Subtitle A sets a cyber workforce strategy, a Cyber Command AI roadmap with industry (Sec. 1602) and budget planning for the cyber mission force. Subtitle C covers AI sandboxes, AI model assessment and security rules for military AI.', 'military_cyber_ai', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119s2296es/html/BILLS-119s2296es.htm', 60);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'military_cyber_ai') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'military_cyber_ai', 20, false, 'yea_supports', 'Div. A, Title XVI, Subtitles A and C (Secs. 1601-1610D, 1621-1628). Subtitle A sets a cyber workforce strategy, a Cyber Command AI roadmap with industry (Sec. 1602) and budget planning for the cyber mission force. Subtitle C covers AI sandboxes, AI model assessment and security rules for military AI. A yea enacts it. Batch 1A section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2296es/html/BILLS-119s2296es.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Defense cybersecurity and IT') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Defense cybersecurity and IT', 'Div. A, Title XVI, Subtitle B (Secs. 1611-1620D): Subtitle B covers Defense Department cybersecurity and information technology, including how its networks are defended.', 'cybersecurity', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119s2296es/html/BILLS-119s2296es.htm', 70);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cybersecurity') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'cybersecurity', 20, false, 'yea_supports', 'Div. A, Title XVI, Subtitle B (Secs. 1611-1620D). Subtitle B covers Defense Department cybersecurity and information technology, including how its networks are defended. A yea enacts it. Batch 1A section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2296es/html/BILLS-119s2296es.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Military child care') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Military child care', 'Div. A, Secs. 556, 558-559: Sec. 556 supports more early child care options for military families, Sec. 558 is a pilot to hire and keep child care workers, and Sec. 559 reports on unmet child care need near bases.', 'child_care', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119s2296es/html/BILLS-119s2296es.htm', 80);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'child_care') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'child_care', 20, false, 'yea_supports', 'Div. A, Secs. 556, 558-559. Sec. 556 supports more early child care options for military families, Sec. 558 is a pilot to hire and keep child care workers, and Sec. 559 reports on unmet child care need near bases. A yea enacts it. Batch 1A section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2296es/html/BILLS-119s2296es.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Subsistence allowance floor and pay clarity') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Subsistence allowance floor and pay clarity', 'Div. A, Title VI, Subtitle A (Secs. 601-604): Sec. 601 ties the enlisted basic allowance for subsistence to the cost of a liberal food plan and says the monthly rate may not go down from the year before. Secs. 602-604 add pay statement details, better housing allowance rate figuring and a pay education campaign.', 'military_pay_families', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119s2296es/html/BILLS-119s2296es.htm', 90);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'military_pay_families') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'military_pay_families', 20, false, 'yea_supports', 'Div. A, Title VI, Subtitle A (Secs. 601-604). Sec. 601 ties the enlisted basic allowance for subsistence to the cost of a liberal food plan and says the monthly rate may not go down from the year before. Secs. 602-604 add pay statement details, better housing allowance rate figuring and a pay education campaign. A yea enacts it. Batch 1A section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2296es/html/BILLS-119s2296es.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Repeal of DoD diversity provisions') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Repeal of DoD diversity provisions', 'Div. A, Sec. 920: Sec. 920 removes provisions of law on diversity, equity and inclusion in the Defense Department.', 'end_dei', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119s2296es/html/BILLS-119s2296es.htm', 100);
  END IF;
END $$;
