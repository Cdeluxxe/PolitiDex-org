-- 20270101001091_trump_single_key_audit.sql
-- Trump single-key issue-mapping audit (Dec 28, 2026).
--
-- Applies the section-by-section audit of the 241 Trump formal actions that were
-- mapped to exactly one issue:
--   * adds every audited issue key with its direction and plain-English outcome;
--   * removes the mappings of routine administrative orders and of orders whose
--     tagged issue the text does not support (left unmapped, no weight);
--   * corrects recorded directions and keys (regulatory freeze, Proclamation 10054,
--     Delta water memorandum, HON Rule proclamation) and records Proclamation 10989
--     (election pardons) as opposing pardon_power, which is about limiting it.
-- Items marked for review keep their existing mapping. Executive action issue
-- mappings carry no weight, so no weight is written. Forward-only and idempotent.

DO $$
DECLARE
  m_id integer;
BEGIN

  -- #0 H.R. 6395 (116th Congress) (apply_audit_review_ndaa)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'house' AND congress = 116 AND number = 'H.R. 6395' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'strong_defense', false, 'yea_supports', 'Division A Titles I-IV; Division B: Authorizes appropriations for military activities, procurement and military construction.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'military_pay_families') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'military_pay_families', false, 'yea_supports', 'secs 601, 584-585, 626: Raises uniformed services basic pay 3.0 percent from January 1, 2021, and addresses military child development centers and child care assistance.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'nuclear_weapons') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'nuclear_weapons', false, 'yea_supports', 'secs 3101, 3111, 1632: Authorizes National Nuclear Security Administration programs and sets the acquisition process for the W93 nuclear warhead.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'military_cyber_ai') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'military_cyber_ai', false, 'yea_supports', 'secs 1701, 1708, 231-232: Modifies the Cyber Command mission and gives its commander personnel and acquisition authority, and updates Joint Artificial Intelligence Center activities.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cybersecurity') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'cybersecurity', false, 'yea_supports', 'secs 1705, 1715, 1717, 9402: Strengthens federal network security with CISA support, creates a DHS Joint Cyber Planning Office and state cybersecurity coordinators, and sets federal cyber workforce standards.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'chips_manufacturing') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'chips_manufacturing', false, 'yea_supports', 'sec 9902: Creates a Commerce program of federal financial assistance to build and expand semiconductor fabrication, packaging and research facilities in the United States.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'ukraine_aid') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'ukraine_aid', false, 'yea_supports', 'sec 1235: Extends and modifies the Ukraine Security Assistance Initiative for FY2021.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'israel_military_aid') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'israel_military_aid', false, 'yea_supports', 'sec 1273: Extends authority for security assistance to Israel through 2028 at not less than $3.3 billion.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'russia_sanctions') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'russia_sanctions', false, 'yea_supports', 'secs 1242, 1231, 1233: Expands sanctions on vessels and companies involved in the Nord Stream 2 and TurkStream pipelines and extends limits on military cooperation with Russia.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'china_policy', false, 'yea_supports', 'secs 1251, 1260C: Establishes the Pacific Deterrence Initiative and requires assessment of China defense industrial base.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'border_security', false, 'yea_supports', 'sec 1056: Modifies Defense Department authority to assist Customs and Border Protection in securing the southern land border.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'veterans') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'veterans', false, 'yea_supports', 'secs 9102, 9103: Expands newborn care for children of veterans and eligibility for HUD VASH housing vouchers for homeless veterans.');
    END IF;
  END IF;

  -- #1 Public Law 115-118 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'senate' AND congress = 115 AND number = 'S. 139' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'fisa_surveillance') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'fisa_surveillance', false, 'yea_supports', 'sec 201: Renews Title VII of FISA, which contains Section 702, through December 31, 2023.');
    END IF;
  END IF;

  -- #2 Public Law 115-97 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'house' AND congress = 115 AND number = 'H.R. 1' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tax_middle_class') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'tax_middle_class', false, 'yea_supports', 'secs 11021, 11022: Nearly doubles the standard deduction and increases the child tax credit.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'child_tax_credit') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'child_tax_credit', false, 'yea_supports', 'sec 11022: Increases the child tax credit and modifies its refundable portion.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'corporate_tax_rate') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'corporate_tax_rate', false, 'yea_opposes', 'sec 13001: Lowers the corporate income tax rate to 21 percent.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'estate_tax') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'estate_tax', false, 'yea_opposes', 'sec 11061: Doubles the estate and gift tax basic exclusion from $5 million to $10 million for 2018 through 2025.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'healthcare') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'healthcare', false, 'yea_opposes', 'sec 11081: Reduces the ACA individual mandate penalty to zero starting in 2019.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'paid_leave') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'paid_leave', false, 'yea_supports', 'sec 13403: Creates a temporary employer tax credit for paid family and medical leave.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'lands_energy', false, 'yea_supports', 'sec 20001: Establishes a competitive oil and gas leasing program on the Coastal Plain of the Arctic National Wildlife Refuge.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_preserve') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'lands_preserve', false, 'yea_opposes', 'sec 20001: Opens the ANWR Coastal Plain, previously closed to oil and gas development, to leasing.');
    END IF;
  END IF;

  -- #3 Public Law 116-136 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'house' AND congress = 116 AND number = 'H.R. 748' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'econ_smallbiz') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'econ_smallbiz', false, 'yea_supports', 'sec 1102: Creates the Paycheck Protection Program of forgivable loans to help small businesses keep workers paid.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'snap_benefits') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'snap_benefits', false, 'yea_supports', 'Div. B, SNAP appropriation: Provides an additional $15.81 billion for SNAP, mainly as a contingency reserve.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'veterans') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'veterans', false, 'yea_supports', 'Div. B, VA medical services: Provides an additional $14.4 billion for VA medical services, including support for homeless veterans.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'pandemic_preparedness', false, 'yea_supports', 'Div. B PHSSEF; secs 3102, 3201: Funds vaccine, therapeutic and supply development and purchases, requires the Strategic National Stockpile to include certain medical supplies, and covers COVID testing.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'healthcare') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'healthcare', false, 'yea_supports', 'secs 3201, 3211; Div. B: Requires coverage of COVID diagnostic testing and provides supplemental awards for health centers.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'broadband') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'broadband', false, 'yea_supports', 'Div. B, Rural Utilities Service: Provides $25 million for rural distance learning, telemedicine and broadband plus rural broadband pilot grants.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'election_security') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'election_security', false, 'yea_supports', 'Div. B, Election Assistance Commission: Provides $400 million in election security grants for the 2020 federal election cycle.');
    END IF;
  END IF;

  -- #4 Public Law 119-87 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'senate' AND congress = 119 AND number = 'S. 4465' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'fisa_surveillance') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'fisa_surveillance', false, 'yea_supports', 'sec 1(a): Keeps Title VII of FISA, which contains Section 702, in force through June 12, 2026.');
    END IF;
  END IF;

  -- #5 Executive Order 13765 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13765' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'healthcare_market') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'healthcare_market', false, 'yea_supports', 'sec 4: Directs agencies to encourage a free and open interstate market for health care services and insurance so patients have more options.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'states_federal_power') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'states_federal_power', false, 'yea_supports', 'sec 3: Directs agencies to give states greater flexibility and cooperate with them in running health care programs.');
    END IF;
  END IF;

  -- #7 Executive Order 13767 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13767' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'border_wall') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'border_wall', false, 'yea_supports', 'sec 4: Directs planning, designing and building a physical wall along the southern border.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'deportations') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'deportations', false, 'yea_supports', 'secs 2(d), 6: Directs prompt removal of people whose claims to remain have been rejected and more detention capacity and immigration judges to speed removals.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'asylum_rules') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'asylum_rules', false, 'yea_supports', 'sec 11: Directs the DHS Secretary and Attorney General to ensure asylum claims are handled consistently with the law, including detention of asylum seekers pending a final decision.');
    END IF;
  END IF;

  -- #11 Executive Order 13774 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13774' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'tough_on_crime', false, 'yea_supports', 'secs 1(c), 2(d): Directs the Attorney General to pursue legislation defining new crimes and increasing penalties, including new mandatory minimum sentences, for violence against officers.');
    END IF;
  END IF;

  -- #24 Executive Order 13795 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13795' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_preserve') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'lands_preserve', false, 'yea_opposes', 'secs 4, 5: Bars new or expanded national marine sanctuaries without an energy resource accounting, orders review of recent marine sanctuaries and monuments, and lifts offshore leasing withdrawals.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'permitting_reform', false, 'yea_supports', 'secs 3(c), 9: Orders a streamlined permitting approach for seismic surveys and expedited consideration of incidental take and seismic survey permits.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'gov_regulation', false, 'yea_supports', 'secs 6-8, 11: Orders review and possible revision or rescission of the offshore financial assurance policy, the well control rule, the offshore air rule and the Arctic drilling rule to cut regulatory burdens.');
    END IF;
  END IF;

  -- #27 Executive Order 13798 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13798' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'free_speech') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'free_speech', false, 'yea_supports', 'sec 2: Directs agencies to respect and protect the freedom of persons and organizations to engage in religious and political speech, including speech on moral or political issues.');
    END IF;
  END IF;

  -- #32 Executive Order 13807 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13807' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'lands_energy', false, 'yea_supports', 'sec 5(g): Directs Interior and Agriculture to lead identification and designation of energy right of way corridors on federal lands for expedited review of energy projects.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'disaster_resilience') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'disaster_resilience', false, 'yea_opposes', 'sec 6: Revokes EO 13690, which established the Federal Flood Risk Management Standard.');
    END IF;
  END IF;

  -- #40 Executive Order 13820 (unmap)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13820' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'election_integrity';
  END IF;

  -- #71 Executive Order 13878 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13878' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'housing') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'housing', false, 'yea_supports', 'Sec. 2: Sets policy to increase housing supply by removing barriers that raise the cost of building homes.');
    END IF;
  END IF;

  -- #77 Executive Order 13890 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13890' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'healthcare_market') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'healthcare_market', false, 'yea_supports', 'Sec. 3(b), Sec. 7, Sec. 9(b): Moves Medicare toward market pricing and competition, including site-neutral payments and studying competitive bidding.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'health_price_transparency') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'health_price_transparency', false, 'yea_supports', 'Sec. 8(a): Directs HHS to give seniors better quality and cost data to compare providers and plans.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'gov_regulation', false, 'yea_supports', 'Sec. 5(a), Sec. 10: Directs HHS to propose eliminating Medicare billing, supervision and licensure rules stricter than law requires and other regulations that burden providers.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'social_security') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'social_security', false, 'yea_supports', 'Sec. 11(a): Directs HHS and SSA to revise rules so seniors who opt out of Medicare Part A keep their Social Security retirement benefits.');
    END IF;
  END IF;

  -- #78 Executive Order 13893 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13893' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'national_debt') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'national_debt', false, 'yea_supports', 'Sec. 2, Sec. 8: Sets policy to control federal spending and lets the OMB Director pursue further deficit reduction through agency actions.');
    END IF;
  END IF;

  -- #86 Executive Order 13925 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13925' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'free_speech') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'free_speech', false, 'yea_supports', 'Sec. 3, Sec. 4, Sec. 5: Orders review of federal ad spending on platforms, FTC review of deceptive moderation, and a DOJ working group on state action against online censorship.');
    END IF;
  END IF;

  -- #88 Executive Order 13929 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13929' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'police_reform') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'police_reform', false, 'yea_supports', 'Sec. 2(c), Sec. 3: Requires credentialing standards that ban chokeholds except where deadly force is lawful, and creates a database tracking officers terminated or convicted for excessive force.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'justice_balance') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'justice_balance', false, 'yea_supports', 'Sec. 2, Sec. 3, Sec. 5(b): Pairs support for police with use-of-force standards, de-escalation training and accountability for misconduct.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'health_mental') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'health_mental', false, 'yea_supports', 'Sec. 4(b)-(d): Directs training and co-responder programs pairing social workers with police, and prioritizes resources for community mental health, addiction and homelessness models.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'homeless') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'homeless', false, 'yea_supports', 'Sec. 4(c)-(d): Directs HHS to survey and fund community-support models addressing homelessness alongside mental health and addiction.');
    END IF;
  END IF;

  -- #94 Executive Order 13937 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13937' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'health_drug_prices') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'health_drug_prices', false, 'yea_supports', 'Sec. 2, Sec. 3: Requires federally qualified health centers to sell insulin and epinephrine to eligible low-income patients at their discounted purchase price plus a small fee.');
    END IF;
  END IF;

  -- #95 Executive Order 13942 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13942' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'china_policy', false, 'yea_supports', 'Sec. 1: Targets a Chinese-owned app over Chinese government access to Americans data.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'privacy_rights') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'privacy_rights', false, 'yea_supports', 'Sec. 1: Acts to stop TikTok user data such as location and browsing history from reaching the Chinese government.');
    END IF;
  END IF;

  -- #100 Executive Order 13951 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13951' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'health_drug_prices') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'health_drug_prices', false, 'yea_supports', 'Sec. 4(a): Directs faster generic and biosimilar approvals and safe importation of cheaper drugs.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'health_price_transparency') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'health_price_transparency', false, 'yea_supports', 'Sec. 4(b): Directs agencies to keep giving patients price and quality information before care and to show hospital price transparency compliance on Medicare.gov.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'healthcare_market') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'healthcare_market', false, 'yea_supports', 'Sec. 3: Directs agencies to maintain and build on actions expanding affordable coverage options.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'veterans') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'veterans', false, 'yea_supports', 'Sec. 5(a): Directs HHS and VA to keep improving quality of care for veterans.');
    END IF;
  END IF;

  -- #103 Executive Order 13957 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13957' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'union_rights') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'union_rights', false, 'yea_opposes', 'Sec. 5(e): Directs agency heads to petition the Federal Labor Relations Authority, as necessary, to exclude Schedule F positions from collective bargaining units.');
    END IF;
  END IF;

  -- #106 Executive Order 13969 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13969' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'disability_services') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'disability_services', false, 'yea_supports', 'Sec. 2(iii): Allows the emergency learning scholarships to pay for special education and related services, including therapies, for disadvantaged children without in-person learning.');
    END IF;
  END IF;

  -- #108 Executive Order 13976 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13976' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'gov_waste', false, 'yea_supports', 'Sec. 2(b), Sec. 4: Directs the Subcabinet to identify overlapping federal wildfire councils and working groups and recommend consolidating them to reduce duplication.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'grid_reliability') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'grid_reliability', false, 'yea_supports', 'Sec. 5(i): Requires federal land managers to use a uniform approach when approving utility clearing of vegetation around power lines, to maintain grid reliability or reduce wildfire risk.');
    END IF;
  END IF;

  -- #110 Executive Order 13979 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13979' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'gov_regulation', false, 'yea_supports', 'Sec. 2(a), Sec. 4: Requires appointee approval before an agency starts or issues a rule, and orders agencies to review significant rules from the previous 12 years to see whether an appointee issued them.');
    END IF;
  END IF;

  -- #112 Executive Order 13983 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 13983' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'gov_transparency', false, 'yea_opposes', 'Sec. 1: Ends the EO 13770 ethics commitments for executive branch appointees, including limits on accepting gifts from lobbyists, working on matters involving former employers, and representing foreign governments.');
    END IF;
  END IF;

  -- #115 Executive Order 14151 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14151' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'federal_workforce_cuts') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'federal_workforce_cuts', false, 'yea_supports', 'Sec. 2(b)(i): Requires each agency to eliminate, to the maximum extent allowed by law, all DEI, DEIA and environmental justice offices and positions within 60 days.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cut_spending') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'cut_spending', false, 'yea_supports', 'Sec. 2(b): Cuts federal spending on DEI and equity by ending equity-related grants and contracts and requiring agencies to report and assess the cost of these programs.');
    END IF;
  END IF;

  -- #117 Executive Order 14162 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14162' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'america_first') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'america_first', false, 'yea_supports', 'Sec. 2, Sec. 3(a)-(c), Sec. 3(g): Puts U.S. interests first in international agreements and energy negotiations, exiting the Paris Agreement and other UN climate commitments.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'america_first_fp') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'america_first_fp', false, 'yea_supports', 'Sec. 3(c), Sec. 3(e), Sec. 3(f): Ends all U.S. financial commitments under the UN climate convention and directs agencies to rescind the frozen funds and reverse policies that carried out the International Climate Finance Plan.');
    END IF;
  END IF;

  -- #118 Executive Order 14163 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14163' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'states_federal_power') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'states_federal_power', false, 'yea_supports', 'Sec. 3(d): Requires State and HHS to carry out consultations with state and local governments on every admitted refugee, and directs DHS to propose a larger role for them in deciding where refugees are resettled.');
    END IF;
  END IF;

  -- #119 Executive Order 14164 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14164' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'death_penalty') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'death_penalty', false, 'yea_supports', 'Sec. 3(a)-(b), Sec. 4, Sec. 5: Directs the Attorney General to seek the death penalty for the gravest federal crimes, reversing the prior Justice Department moratorium, to keep lethal-injection drugs available to states, and to seek reversal of Supreme Court precedents that limit capital punishment.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'back_police') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'back_police', false, 'yea_supports', 'Sec. 3(b)(i), Sec. 6: Directs the Justice Department to seek the death penalty for every federal capital crime involving the murder of a law enforcement officer, urge states to bring capital charges, and coordinate with state and local police against violent crime.');
    END IF;
  END IF;

  -- #120 Executive Order 14168 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14168' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'free_speech') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'free_speech', false, 'yea_supports', 'Sec. 5: The Attorney General must issue guidance protecting people''s right to express the view that there are two sexes, and agencies must prioritize enforcing that right in workplaces and federally funded organizations.');
    END IF;
  END IF;

  -- #121 Executive Order 14169 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14169' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'usaid_foreign_aid') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'usaid_foreign_aid', false, 'yea_supports', 'Sec. 3(a); Sec. 3(c): Stops new development-aid payments to foreign countries, NGOs and contractors, with OMB enforcing the pause, and lets agencies end programs after review.');
    END IF;
  END IF;

  -- #123 Executive Order 14173 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14173' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lgbtq_rights') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'lgbtq_rights', false, 'yea_opposes', 'Sec. 3(a)(iii); Sec. 3(b)(i): Revokes EO 13672 and EO 11246, removing the executive-order rules that specifically barred federal contractors and federal agencies from discriminating based on sexual orientation or gender identity.');
    END IF;
  END IF;

  -- #129 Executive Order 14190 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14190' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lgbtq_rights') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'lgbtq_rights', false, 'yea_opposes', 'Sec. 3(a)(i); Sec. 3(b)(i)-(iii); Sec. 3(c)(iii): Directs agencies to plan the withdrawal of federal funds from schools that teach gender identity or help minors socially transition, and to coordinate legal action against school staff who unlawfully help with such transitions.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'edu_parental') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'edu_parental', false, 'yea_supports', 'Sec. 3(a)(ii); Sec. 3(b)(iii)-(iv): Directs agencies to protect parents'' access to school records and curriculum under FERPA and the Protection of Pupil Rights Amendment, and to withhold funds from schools that hide a child''s social transition from parents.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'civics_education') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'civics_education', false, 'yea_supports', 'Sec. 4(a); Sec. 4(e); Sec. 5: Brings back the 1776 Commission, which EO 13985 had ended, and directs agencies to prioritize federal resources for American history and civics and to check that schools hold Constitution Day programs.');
    END IF;
  END IF;

  -- #131 Executive Order 14193 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14193' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'immig_fentanyl') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'immig_fentanyl', false, 'yea_supports', 'Sec. 1; Sec. 2(a); Sec. 2(h); Sec. 3: Keeps tariffs on Canada and removes the duty-free exemption for small parcels to pressure Canada to stop fentanyl and other drug trafficking, with removal tied to Canada''s enforcement.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'border_security', false, 'yea_supports', 'Sec. 1; Sec. 3(a)-(b): Expands the January 2025 border national emergency to the northern border and ties continued tariffs on Canada to its cooperation against illegal migration and human trafficking.');
    END IF;
  END IF;

  -- #132 Executive Order 14194 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14194' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'border_security', false, 'yea_supports', 'Sec. 1; Sec. 3(a)-(b): Expands the southern border national emergency to cover Mexico''s failure to stop traffickers, and keeps tariffs in place until Mexico takes enough action against illegal migration.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'immig_fentanyl') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'immig_fentanyl', false, 'yea_supports', 'Sec. 1; Sec. 2(g); Sec. 3(a)-(b): Uses tariffs and the end of duty-free small-parcel treatment to pressure Mexico to stop Mexican cartels from smuggling fentanyl and other drugs into the U.S.');
    END IF;
  END IF;

  -- #133 Executive Order 14201 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14201' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lgbtq_rights') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'lgbtq_rights', false, 'yea_opposes', 'Sec. 3(a)(i)-(iii): Orders the Education Department to ensure the 2024 Title IX rule on sex discrimination has no effect, and requires female locker rooms to be limited by biological sex.');
    END IF;
  END IF;

  -- #138 Executive Order 14222 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14222' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'doge') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'doge', false, 'yea_supports', 'Sec. 3(a)-(e); Sec. 3(g)(ii): Gives DOGE team leads in each agency a role in reviewing contracts, grants and travel, and requires monthly reports on payments and travel to the DOGE Service Administrator.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'gov_waste', false, 'yea_supports', 'Sec. 3(a); Sec. 3(b); Sec. 3(e): Requires a written justification before each covered payment, prioritizes checking education and foreign payments for waste, fraud and abuse, and blocks non-essential travel without justification.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'gov_transparency', false, 'yea_supports', 'Sec. 3(a)(ii); Sec. 3(e): Requires agencies to publicly post the justifications for contract and grant payments and for non-essential employee travel.');
    END IF;
  END IF;

  -- #140 Executive Order 14228 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14228' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'immig_fentanyl') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'immig_fentanyl', false, 'yea_supports', 'Sec. 2: Doubles the fentanyl-related tariff on China because China had not taken enough steps to stop synthetic opioids, including fentanyl, from reaching the U.S.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'tariffs_authority', false, 'yea_opposes', 'Sec. 1; Sec. 2: Uses presidential emergency powers under IEEPA to raise the China tariff without new action by Congress.');
    END IF;
  END IF;

  -- #142 Executive Order 14273 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14273' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'insulin_costs') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'insulin_costs', false, 'yea_supports', 'Sec. 7: Requires federally funded community health centers that receive future grants to sell insulin and injectable epinephrine to eligible low-income patients at or below the centers'' discounted 340B price, plus a small fee.');
    END IF;
  END IF;

  -- #144 Executive Order 14288 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14288' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'tough_on_crime', false, 'yea_supports', 'Sec. 3(a)(i); Sec. 3(a)(v)-(vi); Sec. 5: Directs federal agencies to promote aggressive policing, invest in prisons and pursue state and local officials who unlawfully block criminal enforcement.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'police_reform') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'police_reform', false, 'yea_opposes', 'Sec. 3(a)(iv); Sec. 3(b): Expands legal protections for police and orders the Attorney General to modify, end or rescind federal consent decrees and agreements that limit how police departments operate.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'end_dei') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'end_dei', false, 'yea_supports', 'Sec. 5(b): Prioritizes federal prosecution of local jurisdictions whose officials unlawfully discriminate or violate civil rights through DEI initiatives that restrict policing.');
    END IF;
  END IF;

  -- #146 Executive Order 14296 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14296' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'homeless') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'homeless', false, 'yea_supports', 'Sec. 2(a); Sec. 2(d)-(e); Sec. 3: Directs the VA and HUD to provide homeless veterans with housing, housing vouchers and addiction treatment and to restore housing capacity at the West Los Angeles campus.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'housing_support') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'housing_support', false, 'yea_supports', 'Sec. 3; Sec. 2(e): Directs HUD to use housing vouchers to support homeless veterans in Los Angeles and across the country.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'immigrant_benefits') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'immigrant_benefits', false, 'yea_supports', 'Sec. 2(c): Redirects funds that may have been spent on housing or other services for people in the U.S. illegally to building and maintaining the new veterans center.');
    END IF;
  END IF;

  -- #147 Executive Order 14297 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14297' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'econ_corp_account') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'econ_corp_account', false, 'yea_supports', 'Sec. 5(b)(iii): If drugmakers don''t make enough progress, directs the Attorney General and the FTC to take antitrust action against anti-competitive practices by drug companies.');
    END IF;
  END IF;

  -- #148 Executive Order 14302 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14302' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'lands_energy', false, 'yea_supports', 'Sec. 3(b); Sec. 3(h): Directs the Energy Department to expand domestic uranium conversion and enrichment and to back new domestic supply capacity, including uranium milling.');
    END IF;
  END IF;

  -- #152 Executive Order 14337 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14337' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'econ_corp_account') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'econ_corp_account', false, 'yea_opposes', 'Sec. 1: Ending EO 14036 also withdraws its broader competition and antitrust directives covering corporate concentration across labor, agriculture, healthcare and other markets.');
    END IF;
  END IF;

  -- #155 Executive Order 14344 (unmap)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14344' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'civics_education';
  END IF;

  -- #157 Executive Order 14348 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14348' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'america_first_fp') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'america_first_fp', false, 'yea_supports', 'Sec. 3(e); Sec. 4: Directs the State Department to take steps to restrict U.S. foreign assistance to designated countries until they release wrongfully detained Americans and change their behavior.');
    END IF;
  END IF;

  -- #158 Executive Order 14354 (unmap)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14354' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_preserve';
  END IF;

  -- #162 Executive Order 14378 (unmap)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14378' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'disaster_resilience';
  END IF;

  -- #163 Executive Order 14382 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14382' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'tariffs_authority', false, 'yea_opposes', 'Sec. 2(a); Sec. 3; Sec. 5: Uses presidential emergency powers under IEEPA to let the President impose tariffs, for example 25 percent, on any country trading with Iran.');
    END IF;
  END IF;

  -- #164 Executive Order 14396 (unmap)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14396' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'strong_defense';
  END IF;

  -- #165 Executive Order 14397 (unmap)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14397' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'disaster_resilience';
  END IF;

  -- #166 Executive Order 14402 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14402' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'gov_waste', false, 'yea_supports', 'Sec. 2(b)-(d): Limits open-ended cost-reimbursement contracts, which the order says led to overspending, and requires agencies to justify and report every non-fixed-price contract.');
    END IF;
  END IF;

  -- #172 Executive Order 14440 (unmap)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14440' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'america_first';
  END IF;

  -- #180 Presidential Memorandum, 82 FR 8663 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 82 FR 8663' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'permitting_reform', false, 'yea_supports', 'Sec. 3(a)(i)-(iv); Sec. 3(b); Sec. 3(c): Sets a 60-day deadline for the final permit decision, treats the January 2014 Final Supplemental EIS as satisfying NEPA and Endangered Species Act review, keeps earlier permits in force, waives the notice and 15-day delay steps in EO 13337, and orders expedited Corps and Interior approvals.');
    END IF;
  END IF;

  -- #181 Presidential Memorandum, 82 FR 8983 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 82 FR 8983' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'nuclear_weapons') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'nuclear_weapons', false, 'yea_supports', 'Sec. 3(b): Orders a new Nuclear Posture Review to make sure the U.S. nuclear deterrent is modern, robust, and ready.');
    END IF;
  END IF;

  -- #182 Presidential Memorandum, 83 FR 13099 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 83 FR 13099' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'china_policy', false, 'yea_supports', 'Sec. 3(a): Directs Treasury to propose executive action, using any available statutory authority, to address Chinese-directed investment in U.S. industries or technologies deemed important to the United States.');
    END IF;
  END IF;

  -- #183 Presidential Memorandum, 83 FR 16179 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 83 FR 16179' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'border_security', false, 'yea_supports', 'Sec. 2(a)(i), (iii), (vii): Requires a report on measures to end ''catch and release'' by detaining people apprehended for immigration violations and on building or contracting detention facilities at or near the border, including military facilities that could be used.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'deportations') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'deportations', false, 'yea_supports', 'Sec. 3: Requires State and DHS to report within 60 days on measures, including diplomatic ones and INA 243(d) visa sanctions, against countries that refuse to promptly take back their nationals.');
    END IF;
  END IF;

  -- #190 Presidential Memorandum, 85 FR 15335 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 15335' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'states_federal_power') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'states_federal_power', false, 'yea_supports', 'Operative paragraph: Lets states authorize laboratories within the state to develop and perform COVID-19 tests, shifting that testing approval to the states.');
    END IF;
  END IF;

  -- #192 Presidential Memorandum, 85 FR 44679 (unmap)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 44679' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'immig_legal';
  END IF;

  -- #193 Presidential Memorandum, 85 FR 49585 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 49585' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'edu_college_cost') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'edu_college_cost', false, 'yea_supports', 'Sec. 2(a): Extends the pandemic pause on student loan payments and interest through December 31, 2020, lowering what borrowers owe during that period.');
    END IF;
  END IF;

  -- #194 Presidential Memorandum, 85 FR 70039 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 70039' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'lands_energy', false, 'yea_supports', 'Sec. 3; Sec. 4(a)(i)(A): Supports innovative technologies for using domestic natural resources, including fracking and mining for sand and other minerals.');
    END IF;
  END IF;

  -- #197 Presidential Memorandum, 90 FR 16451 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 16451' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'gov_waste', false, 'yea_supports', 'Sec. 1(c)-(d): Expands fraud prosecution programs at SSA (at least 50 U.S. Attorney Offices) and CMS (at least 15), orders SSA to fully carry out inspector general recommendations on missing death records, refers mismatched earnings reports for people aged 100 or older for investigation, and reviews restarting civil monetary penalties.');
    END IF;
  END IF;

  -- #198 Presidential Memorandum, 90 FR 23851 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 23851' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'lands_energy', false, 'yea_supports', 'Sole operative paragraph: Extends the DPA waiver to critical minerals as well as uranium, copper, potash, and gold, easing support for domestic mineral supply chains.');
    END IF;
  END IF;

  -- #199 Presidential Memorandum, 90 FR 38913 (unmap)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 38913' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'america_first_fp';
  END IF;

  -- #200 Presidential Memorandum, 90 FR 8245 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 8245' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'housing') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'housing', false, 'yea_supports', 'Operative paragraph: Directs agencies to pursue actions to lower housing costs and expand housing supply.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'healthcare_costs') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'healthcare_costs', false, 'yea_supports', 'Operative paragraph: Directs agencies to eliminate unnecessary administrative expenses and rent-seeking practices that increase healthcare costs.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'building_appliance_efficiency') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'building_appliance_efficiency', false, 'yea_opposes', 'Operative paragraph: Directs agencies to eliminate counterproductive requirements that raise the cost of home appliances.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'climate_action') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'climate_action', false, 'yea_opposes', 'Operative paragraph: Directs agencies to eliminate climate policies that increase the cost of food and fuel.');
    END IF;
  END IF;

  -- #201 Presidential Memorandum, 90 FR 8249 (apply_correction)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 8249' LIMIT 1;
  IF m_id IS NOT NULL THEN
    UPDATE vr_measure_issues SET support_meaning = 'yea_supports' WHERE measure_id = m_id AND issue_key = 'gov_regulation';
  END IF;

  -- #202 Presidential Memorandum, 90 FR 8251 (unmap)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 8251' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'civil_service_control';
  END IF;

  -- #203 Presidential Memorandum, 90 FR 8471 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 8471' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'tariffs_growth', false, 'yea_supports', 'Sec. 2(a)-(b): Directs Commerce to recommend measures such as a global supplemental tariff to remedy persistent goods trade deficits, and Treasury to study an External Revenue Service to collect tariffs and duties.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tariffs_china') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'tariffs_china', false, 'yea_supports', 'Sec. 3(a)-(c): Directs USTR to review China''s compliance with the Phase One trade agreement and the Section 301 actions and to recommend responses up to and including tariffs.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'china_policy', false, 'yea_supports', 'Sec. 4(c)-(e): Orders reviews of export controls to close loopholes that transfer strategic technology to rivals, of connected-vehicle technology controls, and of the outbound investment program for countries of concern.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'immig_fentanyl') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'immig_fentanyl', false, 'yea_supports', 'Sec. 2(i); Sec. 4(g): Orders assessment of fentanyl and counterfeit goods entering under the $800 duty-free de minimis exemption, and of fentanyl flows from Canada, Mexico, and China, with recommended trade and security measures.');
    END IF;
  END IF;

  -- #204 Presidential Memorandum, 90 FR 8479 (apply_correction)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 8479' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water';
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water_storage') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'water_storage', true, 'yea_supports', 'Operative paragraphs: Directs Commerce and Interior to restart first-term work to route more water from the Sacramento-San Joaquin Delta to the Central Valley and Southern California for a reliable water supply.');
    END IF;
  END IF;

  -- #208 Presidential Memorandum, 91 FR 1659 (unmap)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 1659' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'border_security';
  END IF;

  -- #209 Presidential Memorandum, 91 FR 8063 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 8063' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'nuclear_weapons') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'nuclear_weapons', false, 'yea_supports', 'Sole operative paragraph: Includes supply chains for nuclear warheads and testing platforms among those covered by the DPA waiver.');
    END IF;
  END IF;

  -- #212 Proclamation 10053 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 10053' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'rural_ag', false, 'yea_supports', 'Proclamation paragraph (5): Authorizes USTR to administer USMCA tariff-rate quotas so imports of agricultural goods do not disrupt the orderly marketing of farm goods in the United States.');
    END IF;
  END IF;

  -- #213 Proclamation 10054 (apply_correction)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 10054' LIMIT 1;
  IF m_id IS NOT NULL THEN
    UPDATE vr_measure_issues SET support_meaning = 'yea_opposes' WHERE measure_id = m_id AND issue_key = 'immig_legal';
  END IF;

  -- #215 Proclamation 10126 (unmap)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 10126' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'america_first_fp';
  END IF;

  -- #217 Proclamation 10886 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 10886' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'border_wall') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'border_wall', false, 'yea_supports', 'Sec. 2; Sec. 5: Orders Defense and DHS to immediately build additional physical barriers along the southern border, coordinating with willing governors, and revokes Proclamation 10142, which had stopped border wall construction funding.');
    END IF;
  END IF;

  -- #218 Proclamation 10935 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 10935' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'border_security', false, 'yea_supports', 'Sec. 3(b): Supplements enforcement and removal operations by at least 20,000 officers to carry out an intensive campaign to remove people who remain in the country illegally.');
    END IF;
  END IF;

  -- #219 Proclamation 10948 (unmap)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 10948' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'border_security';
  END IF;

  -- #220 Proclamation 10989 (exception_pardon_oppose)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 10989' LIMIT 1;
  IF m_id IS NOT NULL THEN
    UPDATE vr_measure_issues SET support_meaning = 'yea_opposes' WHERE measure_id = m_id AND issue_key = 'pardon_power';
  END IF;

  -- #222 Proclamation 11041 (apply_correction)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 11041' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'climate_action';
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'air_quality') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'air_quality', true, 'yea_opposes', 'Operative proclamation paragraph: Exempts listed chemical manufacturing sources from the 2024 HON Rule''s Clean Air Act hazardous air pollutant requirements for 2 years past their compliance dates, leaving them under the earlier, weaker standards during that time.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'gov_regulation', false, 'yea_supports', 'Operative proclamation paragraph: Delays compliance deadlines under the HON Rule emissions rule for listed chemical plants by 2 years.');
    END IF;
  END IF;

  -- #237 Proclamation 9811 (apply_audit)
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 9811' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale)
      VALUES (m_id, 'lands_energy', false, 'yea_opposes', 'Operative proclamation paragraphs: Withdraws the monument''s federal lands from entry, sale, or disposal under the public land laws, from mining claims, and from mineral and geothermal leasing, subject to valid existing rights.');
    END IF;
  END IF;
END $$
