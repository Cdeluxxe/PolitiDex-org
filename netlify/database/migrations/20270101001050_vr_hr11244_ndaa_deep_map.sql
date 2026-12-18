-- ────────────────────────────────────────────────────────────────────────────
-- H.R. 11244 (119th Congress, FY2027 NDAA) — section-by-section deep map (provisions + topic sides)
-- ────────────────────────────────────────────────────────────────────────────
-- Approved by the owner Dec 18, 2026 (NDAA coverage audit):
--   1. Adds 18 vr_measure_provisions rows (ordered in core-category tree structure: broad category
--      up top, specific sub-topics underneath) and 17 new vr_measure_issues rows (bringing H.R. 11244
--      from 1 umbrella row to 18 total topic sides) covering all 12 approved defense and non-defense
--      divisions (Divs. A, C, E, F, G, H).
--   2. Updates H.R. 11244's summary to record the full Dec 16, 2026 House suspension vote history
--      (Roll 366, Failed 205-216: R 200-15, D 4-201, I 1-0; no subsequent action on Congress.gov),
--      explicitly noting that H.R. 8800's Sec. 219 was dropped from H.R. 11244, that FISA Title VII
--      reauthorization is a separate bill (H.R. 11245, not inside H.R. 11244), and that under the
--      Dec 17, 2026 scoring-rule spec failed suspension votes will move to the scoring exclusion list
--      while the bill page and provision rows remain full reference.
--   3. Leaves H.R. 8800 untouched.
--
-- NO RANKING FIELDS (owner rule). Each separate idea counts 1 on its topic; every side counts the same.
-- Idempotent: every insert is guarded by NOT EXISTS; summary update only writes when different.
-- MERGE ORDER. Migration 20270101001050. Sorts after main (001047), PR #1733 (001048), and 001049.
-- pack-generation: derived — inserted vr_measure_issues rows move mappingVersion() in netlify/lib/vr-pack.ts.

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE congress = 119 AND chamber = 'house' AND number = 'H.R. 11244' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'H.R. 11244 (119th) is not on file; nothing to map';
    RETURN;
  END IF;

  UPDATE vr_measures
     SET summary = 'Authorizes FY2027 appropriations for Department of Defense military activities, military construction, and Department of Energy defense programs, plus the FY2027 State Department Authorization Act (Div. E), Intelligence Authorization Act (Div. F), Water Resources Development Act of 2026 (Div. G), and Fix Our Forests Act (Div. H). Note: H.R. 8800''s Sec. 219 Israel technology provision was dropped from H.R. 11244, and FISA Title VII reauthorization is a separate bill (H.R. 11245), not inside H.R. 11244. Failed House suspension passage vote 205-216 (R: 200-15, D: 4-201, I: 1-0; Roll 366) on Dec 16, 2026, with no subsequent floor action on Congress.gov. Kept on file as full bill-page and provision reference (failed suspension votes are slated to move to the scoring exclusion list under the Dec 17, 2026 scoring-rule spec).',
         updated_at = now()
   WHERE id = m_id
     AND summary IS DISTINCT FROM 'Authorizes FY2027 appropriations for Department of Defense military activities, military construction, and Department of Energy defense programs, plus the FY2027 State Department Authorization Act (Div. E), Intelligence Authorization Act (Div. F), Water Resources Development Act of 2026 (Div. G), and Fix Our Forests Act (Div. H). Note: H.R. 8800''s Sec. 219 Israel technology provision was dropped from H.R. 11244, and FISA Title VII reauthorization is a separate bill (H.R. 11245), not inside H.R. 11244. Failed House suspension passage vote 205-216 (R: 200-15, D: 4-201, I: 1-0; Roll 366) on Dec 16, 2026, with no subsequent floor action on Congress.gov. Kept on file as full bill-page and provision reference (failed suspension votes are slated to move to the scoring exclusion list under the Dec 17, 2026 scoring-rule spec).';

  -- strong_defense (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'FY2027 DoD, military construction, and DOE defense authorizations (Divs. A–C)') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'FY2027 DoD, military construction, and DOE defense authorizations (Divs. A–C)', 'Divs. A–C authorize FY2027 appropriations for Department of Defense military procurement, RDT&E, operations and maintenance, military personnel end-strengths, military construction, and Department of Energy national security programs. House suspension vote Roll 366 failed 205-216 (R: 200-15, D: 4-201, I: 1-0) on Dec 16, 2026.', 'strong_defense', 'yea_supports', 'https://www.congress.gov/bill/119th-congress/house-bill/11244', 10);
  END IF;

  -- israel_support (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Israel defense cooperation and missile defense (Div. A, Secs. 1216–1219, 1657; Sec. 219 dropped)') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Israel defense cooperation and missile defense (Div. A, Secs. 1216–1219, 1657; Sec. 219 dropped)', 'Div. A, Secs. 1216–1219 and 1657 extend war reserve stockpile authority for Israel, authorize U.S.–Israel subterranean and counter-unmanned systems cooperation, establish the U.S.–Abraham Accords Defense Cooperation Initiative, and support Iron Dome and Israeli cooperative missile defense co-development and co-production. Note: H.R. 8800''s Sec. 219 (U.S.–Israel Defense Technology Cooperation Initiative) was dropped from H.R. 11244.', 'israel_support', 'yea_supports', 'https://www.congress.gov/bill/119th-congress/house-bill/11244', 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'israel_support' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'israel_support', 'yea_supports', 'Div. A, Secs. 1216–1219 and 1657 extend Israel''s war reserve stockpile, subterranean and counter-drone cooperation, the Abraham Accords Defense Cooperation Initiative, and Iron Dome co-development/co-production (noting H.R. 8800''s Sec. 219 was dropped from H.R. 11244). Failed House suspension vote 205-216 (Roll 366) on Dec 16, 2026.', 'https://www.congress.gov/bill/119th-congress/house-bill/11244');
  END IF;

  -- ukraine_aid (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Ukraine military intelligence, third-party transfers, and USAI (Div. A, Secs. 1226, 1228, 1230; Div. E, Sec. 5785)') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Ukraine military intelligence, third-party transfers, and USAI (Div. A, Secs. 1226, 1228, 1230; Div. E, Sec. 5785)', 'Div. A, Secs. 1226, 1228, and 1230 extend military intelligence support for Ukraine, pre-approve purchase and third-party transfer of covered defense articles for Ukraine, and modify the Ukraine Security Assistance Initiative; Div. E, Sec. 5785 authorizes the Ukraine Energy Security and Resilience Program.', 'ukraine_aid', 'yea_supports', 'https://www.congress.gov/bill/119th-congress/house-bill/11244', 110);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'ukraine_aid' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'ukraine_aid', 'yea_supports', 'Div. A, Secs. 1226, 1228, and 1230 extend military intelligence support, pre-approve third-party defense article transfers, and modify USAI for Ukraine, alongside the Ukraine Energy Security and Resilience Program (Div. E, Sec. 5785). Failed House suspension vote 205-216 (Roll 366) on Dec 16, 2026.', 'https://www.congress.gov/bill/119th-congress/house-bill/11244');
  END IF;

  -- ukraine_policy (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Ukraine sovereignty protection and unmanned-systems collaboration (Div. A, Secs. 1074, 1225; Div. F, Sec. 6811)') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Ukraine sovereignty protection and unmanned-systems collaboration (Div. A, Secs. 1074, 1225; Div. F, Sec. 6811)', 'Div. A, Sec. 1225 extends the prohibition on using funds to recognize Russian sovereignty over internationally recognized territory of Ukraine; Sec. 1074 requires a report on U.S.–Ukraine collaboration on unmanned and counter-unmanned systems; Div. F, Sec. 6811 extends the Ukraine lessons-learned working group.', 'ukraine_policy', 'yea_supports', 'https://www.congress.gov/bill/119th-congress/house-bill/11244', 120);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'ukraine_policy' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'ukraine_policy', 'yea_supports', 'Div. A, Sec. 1225 bars funds recognizing Russian sovereignty over Ukrainian territory, Sec. 1074 directs U.S.–Ukraine unmanned-systems collaboration reporting, and Div. F, Sec. 6811 extends the Ukraine lessons-learned working group. Failed House suspension vote 205-216 (Roll 366) on Dec 16, 2026.', 'https://www.congress.gov/bill/119th-congress/house-bill/11244');
  END IF;

  -- taiwan_support (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Taiwan Security Cooperation Initiative and PRC deterrence (Div. A, Secs. 1243, 1254; Div. E, Secs. 5643–5645 & Title LVII Sub. B; Div. F, Sec. 6605)') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Taiwan Security Cooperation Initiative and PRC deterrence (Div. A, Secs. 1243, 1254; Div. E, Secs. 5643–5645 & Title LVII Sub. B; Div. F, Sec. 6605)', 'Div. A, Secs. 1243 and 1254 extend and modify the Taiwan Security Cooperation Initiative and Taiwan capabilities reporting; Div. E, Secs. 5643–5645 and Title LVII, Subtitle B (Deter PRC Aggression Against Taiwan Act) authorize funds and deterrence tools supporting Taiwan; Div. F, Sec. 6605 directs a China–Taiwan Warning Strategy.', 'taiwan_support', 'yea_supports', 'https://www.congress.gov/bill/119th-congress/house-bill/11244', 130);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'taiwan_support' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'taiwan_support', 'yea_supports', 'Div. A, Secs. 1243 and 1254 extend the Taiwan Security Cooperation Initiative and capabilities reporting, reinforced by Div. E Taiwan funding and the Deter PRC Aggression Against Taiwan Act and Div. F, Sec. 6605 warning strategy. Failed House suspension vote 205-216 (Roll 366) on Dec 16, 2026.', 'https://www.congress.gov/bill/119th-congress/house-bill/11244');
  END IF;

  -- china_policy (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'China supply-chain, procurement, and military oversight restrictions (Div. A, Secs. 861, 1241–1242, 1253, 1522; Div. F, Sec. 6606)') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'China supply-chain, procurement, and military oversight restrictions (Div. A, Secs. 861, 1241–1242, 1253, 1522; Div. F, Sec. 6606)', 'Div. A, Sec. 861 tightens supply-chain risk information requirements, Sec. 1241 updates public reporting on Chinese military companies in the U.S., Sec. 1242 bars funds for PRC-tied entertainment projects, Sec. 1253 extends the annual PRC military power report, Sec. 1522 bars procurement from IT providers sharing cyber vulnerabilities with countries of concern, and Div. F, Sec. 6606 bars intelligence-community use of covered Chinese products and services.', 'china_policy', 'yea_supports', 'https://www.congress.gov/bill/119th-congress/house-bill/11244', 140);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'china_policy' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'china_policy', 'yea_supports', 'Div. A, Secs. 861, 1241–1242, 1253, and 1522 plus Div. F, Sec. 6606 tighten supply-chain, IT procurement, PRC entertainment funding, and intelligence-community restrictions against the PRC and extend PRC military reporting. Failed House suspension vote 205-216 (Roll 366) on Dec 16, 2026.', 'https://www.congress.gov/bill/119th-congress/house-bill/11244');
  END IF;

  -- military_pay_families (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Military pay, housing allowance, and family benefits (Div. A, Title VI, Secs. 601–653)') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Military pay, housing allowance, and family benefits (Div. A, Title VI, Secs. 601–653)', 'Div. A, Title VI (Secs. 601–653) updates FY2027 basic pay authority, extends expiring bonus and special-pay authorities, raises maximum hostile-fire and imminent-danger pay (Sec. 606), makes temporary Basic Allowance for Housing increases permanent (Sec. 611), adjusts death gratuity for cost of living (Sec. 631), requires PCS food-access and child-care information (Sec. 652), and covers retired pay through the Military Retirement Fund (Sec. 653).', 'military_pay_families', 'yea_supports', 'https://www.congress.gov/bill/119th-congress/house-bill/11244', 150);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'military_pay_families' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'military_pay_families', 'yea_supports', 'Div. A, Title VI (Secs. 601–653) authorizes FY2027 military basic pay increases, bonus extensions, higher hostile-fire pay, permanent BAH authority, death-gratuity COLAs, PCS family information, and Military Retirement Fund payments. Failed House suspension vote 205-216 (Roll 366) on Dec 16, 2026.', 'https://www.congress.gov/bill/119th-congress/house-bill/11244');
  END IF;

  -- nuclear_weapons (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Nuclear forces, deterrence, and NNSA national security programs (Div. A, Title XVI, Sub. C, Secs. 1631–1639; Div. C, Sec. 3101)') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Nuclear forces, deterrence, and NNSA national security programs (Div. A, Title XVI, Sub. C, Secs. 1631–1639; Div. C, Sec. 3101)', 'Div. A, Title XVI, Subtitle C (Secs. 1631–1639) updates nuclear weapons employment strategy reporting, biennial stockpile and delivery-system plans, nuclear command-and-control cyber resilience assessments, conventional-nuclear integration, and multipolar nuclear deterrence strategy; Div. C, Sec. 3101 authorizes National Nuclear Security Administration programs.', 'nuclear_weapons', 'yea_supports', 'https://www.congress.gov/bill/119th-congress/house-bill/11244', 160);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'nuclear_weapons' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'nuclear_weapons', 'yea_supports', 'Div. A, Title XVI, Subtitle C (Secs. 1631–1639) and Div. C, Sec. 3101 authorize NNSA nuclear security programs and strengthen nuclear stockpile, command-and-control cyber resilience, and deterrence planning. Failed House suspension vote 205-216 (Roll 366) on Dec 16, 2026.', 'https://www.congress.gov/bill/119th-congress/house-bill/11244');
  END IF;

  -- cybersecurity (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Military cyber operations, post-quantum cryptography, and CMMC grants (Div. A, Title XV, Subs. A–B, Secs. 1501–1537)') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Military cyber operations, post-quantum cryptography, and CMMC grants (Div. A, Title XV, Subs. A–B, Secs. 1501–1537)', 'Div. A, Title XV, Subtitles A–B (Secs. 1501–1537) expand Cyber Command private-sector coordination (Sec. 1503), integrate critical-infrastructure and OT security into readiness exercises (Sec. 1505), create a civilian cyber auxiliary pilot (Sec. 1507), advance post-quantum cryptography adoption (Sec. 1521), and authorize CMMC assessment grants for small businesses and new entrants (Sec. 1523).', 'cybersecurity', 'yea_supports', 'https://www.congress.gov/bill/119th-congress/house-bill/11244', 170);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cybersecurity' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'cybersecurity', 'yea_supports', 'Div. A, Title XV, Subtitles A–B (Secs. 1501–1537) expand Cyber Command coordination, critical-infrastructure cyber exercises, post-quantum cryptography adoption, and small-business CMMC assessment grants. Failed House suspension vote 205-216 (Roll 366) on Dec 16, 2026.', 'https://www.congress.gov/bill/119th-congress/house-bill/11244');
  END IF;

  -- military_cyber_ai (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Defense and intelligence AI frameworks, agents, and governance (Div. A, Sec. 234 & Title XV, Sub. D, Secs. 1541–1549; Div. F, Title LXVII)') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Defense and intelligence AI frameworks, agents, and governance (Div. A, Sec. 234 & Title XV, Sub. D, Secs. 1541–1549; Div. F, Title LXVII)', 'Div. A, Sec. 234 and Title XV, Subtitle D (Secs. 1541–1549) establish autonomous and AI-enabled systems policy, AI incident reporting, a Rapid Deployment Framework for AI models (Sec. 1544), a secure AI agent ecosystem (Sec. 1546), and a DoD generative AI roadmap (Sec. 1548); Div. F, Title LXVII (Secs. 6701–6709) sets Intelligence Community AI standards and targeting-workflow reviews.', 'military_cyber_ai', 'yea_supports', 'https://www.congress.gov/bill/119th-congress/house-bill/11244', 180);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'military_cyber_ai' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'military_cyber_ai', 'yea_supports', 'Div. A, Sec. 234 and Title XV, Subtitle D (Secs. 1541–1549) plus Div. F, Title LXVII establish DoD and IC AI deployment frameworks, secure AI agent ecosystems, generative AI roadmaps, and AI targeting-review standards. Failed House suspension vote 205-216 (Roll 366) on Dec 16, 2026.', 'https://www.congress.gov/bill/119th-congress/house-bill/11244');
  END IF;

  -- foreign_balance (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Department of State authorization and diplomacy (Div. E, Jeanne Shaheen State Dept. Authorization Act for FY2027, Titles LI–LVII)') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Department of State authorization and diplomacy (Div. E, Jeanne Shaheen State Dept. Authorization Act for FY2027, Titles LI–LVII)', 'Div. E (Jeanne Shaheen Department of State Authorization Act for Fiscal Year 2027, Titles LI–LVII) authorizes State Department operations, Foreign Service management and recruitment reforms, international economic, energy, and arms-control programs, regional diplomacy provisions, and targeted sanctions including subsea cables and shadow-fleet enforcement.', 'foreign_balance', 'yea_supports', 'https://www.congress.gov/bill/119th-congress/house-bill/11244', 190);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'foreign_balance' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'foreign_balance', 'yea_supports', 'Div. E, Sec. 5001 (Jeanne Shaheen Department of State Authorization Act for FY2027, Titles LI–LVII) authorizes FY2027 State Department diplomacy, Foreign Service reforms, arms-control programs, and targeted sanctions. Failed House suspension vote 205-216 (Roll 366) on Dec 16, 2026.', 'https://www.congress.gov/bill/119th-congress/house-bill/11244');
  END IF;

  -- end_dei (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Repeal of diversity requirement for military selection boards (Div. A, Sec. 502)') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Repeal of diversity requirement for military selection boards (Div. A, Sec. 502)', 'Div. A, Sec. 502 amends 10 U.S.C. 573(b) and related military personnel provisions to repeal statutory diversity requirements for warrant officer and officer selection boards.', 'end_dei', 'yea_supports', 'https://www.congress.gov/bill/119th-congress/house-bill/11244', 200);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'end_dei' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'end_dei', 'yea_supports', 'Div. A, Sec. 502 repeals statutory diversity requirements for military warrant officer and officer selection boards. Failed House suspension vote 205-216 (Roll 366) on Dec 16, 2026.', 'https://www.congress.gov/bill/119th-congress/house-bill/11244');
  END IF;

  -- privacy_rights (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Intelligence Authorization Act domestic-activity limits; FISA excluded (Div. F, Secs. 6301, 6513)') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Intelligence Authorization Act domestic-activity limits; FISA excluded (Div. F, Secs. 6301, 6513)', 'Div. F (Intelligence Authorization Act for FY2027), Sec. 6301 restricts National Counterterrorism Center domestic counterterrorism intelligence activities solely to what is necessary for its international terrorism mission, and Sec. 6513 modifies annual reporting on U.S. persons on the terrorist watchlist. Note: FISA Title VII reauthorization is a separate bill (H.R. 11245) and is NOT inside H.R. 11244.', 'privacy_rights', 'yea_supports', 'https://www.congress.gov/bill/119th-congress/house-bill/11244', 210);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'privacy_rights' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'privacy_rights', 'yea_supports', 'Div. F, Secs. 6301 and 6513 limit National Counterterrorism Center domestic intelligence activities to international-terrorism missions and update U.S.-person watchlist reporting; FISA Title VII reauthorization is a separate bill (H.R. 11245), not inside H.R. 11244. Failed House suspension vote 205-216 (Roll 366) on Dec 16, 2026.', 'https://www.congress.gov/bill/119th-congress/house-bill/11244');
  END IF;

  -- foreign_election_interference (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Intelligence reporting and whistleblower protections on foreign election threats (Div. F, Secs. 6305, 6650)') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Intelligence reporting and whistleblower protections on foreign election threats (Div. F, Secs. 6305, 6650)', 'Div. F, Sec. 6305 limits Office of the Director of National Intelligence funds pending submission of reports on foreign threats to Federal elections, and Sec. 6650 prohibits reprisal without cause against intelligence-community employees producing analyses on foreign election interference or influence.', 'foreign_election_interference', 'yea_supports', 'https://www.congress.gov/bill/119th-congress/house-bill/11244', 300);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'foreign_election_interference' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'foreign_election_interference', 'yea_supports', 'Div. F, Secs. 6305 and 6650 tie ODNI funds to foreign election-threat reports and protect IC analysts producing foreign election-interference assessments from reprisal without cause. Failed House suspension vote 205-216 (Roll 366) on Dec 16, 2026.', 'https://www.congress.gov/bill/119th-congress/house-bill/11244');
  END IF;

  -- nuclear_power (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'DoD installation and operational nuclear energy and DOE nuclear energy (Div. A, Secs. 311, 315–317; Div. C, Sec. 3104)') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'DoD installation and operational nuclear energy and DOE nuclear energy (Div. A, Secs. 311, 315–317; Div. C, Sec. 3104)', 'Div. A, Sec. 311 includes nuclear energy in Department of Defense energy policy, Sec. 315 clarifies installation and operational nuclear energy authorities, Sec. 316 updates the Advanced Nuclear Transition Working Group, Sec. 317 modifies the Navy installation nuclear energy pilot, and Div. C, Sec. 3104 authorizes DOE nuclear energy programs.', 'nuclear_power', 'yea_supports', 'https://www.congress.gov/bill/119th-congress/house-bill/11244', 400);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'nuclear_power' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'nuclear_power', 'yea_supports', 'Div. A, Secs. 311 and 315–317 plus Div. C, Sec. 3104 add nuclear energy to DoD energy policy, advance installation/operational nuclear pilots, and authorize DOE nuclear energy programs. Failed House suspension vote 205-216 (Roll 366) on Dec 16, 2026.', 'https://www.congress.gov/bill/119th-congress/house-bill/11244');
  END IF;

  -- water (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Water Resources Development Act of 2026 and drinking/wastewater infrastructure (Div. G, Titles LXXI–LXXII)') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Water Resources Development Act of 2026 and drinking/wastewater infrastructure (Div. G, Titles LXXI–LXXII)', 'Div. G (Sam Graves Water Resources Development Act of 2026, Titles LXXI–LXXII) authorizes Army Corps of Engineers civil-works water resources studies, levee and dam safety, contaminated-sediment remediation, and Clean Water Act and Safe Drinking Water Act drinking-water and wastewater infrastructure programs.', 'water', 'yea_supports', 'https://www.congress.gov/bill/119th-congress/house-bill/11244', 410);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 'yea_supports', 'Div. G, Sec. 7001 (Sam Graves Water Resources Development Act of 2026, Titles LXXI–LXXII) authorizes Army Corps water-resources, levee, dam-safety, and Clean Water / Safe Drinking Water infrastructure programs. Failed House suspension vote 205-216 (Roll 366) on Dec 16, 2026.', 'https://www.congress.gov/bill/119th-congress/house-bill/11244');
  END IF;

  -- disaster_resilience (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Fix Our Forests Act wildfire risk reduction and space-based wildfire data (Div. H, Titles XCI–XCIII; Div. A, Sec. 1606)') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Fix Our Forests Act wildfire risk reduction and space-based wildfire data (Div. H, Titles XCI–XCIII; Div. A, Sec. 1606)', 'Div. H (Fix Our Forests, Titles XCI–XCIII) designates high-priority fireshed management areas, establishes a Wildland Fire Intelligence Center, expands emergency wildfire risk reduction, prescribed fire, and community wildfire mitigation; Div. A, Sec. 1606 authorizes commercial space-based data procurement to support wildfire resilience.', 'disaster_resilience', 'yea_supports', 'https://www.congress.gov/bill/119th-congress/house-bill/11244', 420);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'disaster_resilience' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'disaster_resilience', 'yea_supports', 'Div. H (Fix Our Forests, Titles XCI–XCIII) and Div. A, Sec. 1606 expand fireshed wildfire management, a Wildland Fire Intelligence Center, community wildfire mitigation, and commercial space-based wildfire data. Failed House suspension vote 205-216 (Roll 366) on Dec 16, 2026.', 'https://www.congress.gov/bill/119th-congress/house-bill/11244');
  END IF;

  -- lands_balance (yea_supports)
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Landscape-scale forest restoration, good-neighbor stewardship, and reforestation (Div. H, Titles XCI–XCII, Secs. 9104, 9111–9115)') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Landscape-scale forest restoration, good-neighbor stewardship, and reforestation (Div. H, Titles XCI–XCII, Secs. 9104, 9111–9115)', 'Div. H, Titles XCI–XCII (Secs. 9104, 9111–9115, and Subtitle C) expand shared stewardship, good-neighbor agreements, stewardship end-result contracting, locally led restoration, Joint Chiefs Landscape Restoration Partnership projects, vegetation management, and reforestation across federal and adjacent forest lands.', 'lands_balance', 'yea_supports', 'https://www.congress.gov/bill/119th-congress/house-bill/11244', 430);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_balance' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_balance', 'yea_supports', 'Div. H, Secs. 9104 and 9111–9115 (Titles XCI–XCII) expand shared stewardship, good-neighbor agreements, stewardship contracting, locally led forest restoration, and reforestation across public and adjacent lands. Failed House suspension vote 205-216 (Roll 366) on Dec 16, 2026.', 'https://www.congress.gov/bill/119th-congress/house-bill/11244');
  END IF;
END $$;
