-- ────────────────────────────────────────────────────────────────────────────
-- Thomas Massie flagship record fill — 119th Congress bills he sponsored.
--
-- WHAT IT ADDS. Eight vr_measures rows for 119th House bills sponsored by
-- Rep. Thomas Massie that were not yet on file, their canonical issue mappings
-- (every issue key each section of the bill text touches), and Massie's
-- sponsor position on each:
--   · H.R. 2267  NICS Data Reporting Act of 2026 — passed the House by voice vote
--                on 2026-05-12 (engrossed text BILLS-119hr2267eh); received in the
--                Senate 2026-05-13.
--   · H.R. 11387 Freedom to Fix Act — introduced 2026-12-11.
--   · H.R. 10221 Flock-Off Act — introduced 2026-09-02.
--   · H.R. 8591  No Capital Gains Tax on Family Farms Act — introduced 2026-04-30.
--   · H.R. 7601  No Immunity for Glyphosate Act — introduced 2026-02-20.
--   · H.R. 5066  Safe Students Act — introduced 2025-08-29.
--   · H.R. 3795  Gold Reserve Transparency Act of 2025 — introduced 2025-06-06.
--   · H.R. 8470  Surveillance Accountability Act — introduced 2026-04-23.
--
-- It also adds Massie's missing sponsor position on three measures already on
-- file: H.R. 1846 (Federal Reserve Board Abolition Act), H.R. 6508 (NATO Act)
-- and H.R. 4388 (PREP Repeal Act). Those measures and their mappings are not
-- otherwise changed.
--
-- No roll call or member vote is added. H.R. 2267 passed by voice vote, so there
-- is no roll call to record.
--
-- Idempotent: each block selects its measure first and creates it only when
-- missing, mappings are guarded by NOT EXISTS, and positions use
-- ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING.
-- ────────────────────────────────────────────────────────────────────────────

-- H.R. 2267 · 119th · NICS Data Reporting Act of 2026
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 2267'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 2267', 'NICS Data Reporting Act of 2026',
      'NICS Data Reporting Act of 2026', 'Requires the Attorney General to submit to the House and Senate Judiciary Committees, annually, a report with the demographic data of persons determined to be ineligible to purchase a firearm based on a National Instant Criminal Background Check System (NICS) check, disaggregated by the reason for ineligibility, including persons whose determination was overturned on appeal. Introduced 2025-03-21 by Rep. Massie; reported amended by House Judiciary 2025-10-03 (H. Rept. 119-336); passed the House by voice vote 2026-05-12; received in the Senate 2026-05-13.', TIMESTAMPTZ '2025-03-21T00:00:00Z', 'massie', 'passed_house',
      'https://www.congress.gov/bill/119th-congress/house-bill/2267', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/2267', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr2267.xml', 'mappingReadFrom', 'engrossed', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2267eh/html/BILLS-119hr2267eh.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', 100, true, 'yea_supports', 'Sec. 2 (NICS Report). Sec. 2 requires the Attorney General to submit to Congress an annual report containing "the demographic data of persons who were determined to be ineligible to purchase a firearm" by a NICS check, disaggregated by reason, including race, ethnicity, national origin, sex, gender, age, disability, average annual income and English language proficiency, and the same data for persons whose determination was overturned on appeal. Publishing data the government holds is this key''s subject, so a yea supports it. Passed the House by voice vote 2026-05-12.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2267eh/html/BILLS-119hr2267eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'congress_oversight') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'congress_oversight', 60, false, 'yea_supports', 'Sec. 2 (NICS Report). Sec. 2 sends the annual NICS denial report to "the Committee on the Judiciary of the Senate and the Committee on the Judiciary of the House of Representatives", giving Congress recurring oversight of how the federal background check system denies purchases and how appeals overturn those denials. A yea supports congressional oversight.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2267eh/html/BILLS-119hr2267eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gun_rights') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gun_rights', 40, false, 'yea_supports', 'Sec. 2 (NICS Report). The report covers people "determined to be ineligible to purchase a firearm based on a background check" and those whose denial "was overturned on appeal", putting on the record who the federal background check system blocks from buying a gun and how often those denials are reversed. It does not change who may buy a firearm, so the weight is secondary.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2267eh/html/BILLS-119hr2267eh.htm');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note) VALUES
    (m_id, 'massie', 'sponsor', true, TIMESTAMPTZ '2025-03-21T00:00:00Z',
     'https://www.congress.gov/bill/119th-congress/house-bill/2267/cosponsors', 'Lead sponsor. Introduced H.R. 2267 on 2025-03-21 and moved to suspend the rules and pass it on 2026-05-12; passed the House by voice vote the same day.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- H.R. 11387 · 119th · Freedom to Fix Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 11387'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 11387', 'Freedom to Fix Act',
      'Freedom to Fix Act', 'Amends section 1201 of title 17, United States Code, to provide that circumventing technological access controls, or providing circumvention tools, is not a violation when done for the diagnosis, maintenance, or repair of digital electronic equipment or for cybersecurity research on it. Medical devices and equipment made for use in a medical setting are excluded. Introduced 2026-12-11 by Rep. Massie for himself and Rep. Perez and referred to the House Judiciary Committee.', TIMESTAMPTZ '2026-12-11T00:00:00Z', 'massie', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/11387', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/11387', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr11387.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11387ih/html/BILLS-119hr11387ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'right_to_repair') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'right_to_repair', 100, true, 'yea_supports', 'Sec. 2. Sec. 2 adds a subsection (l) to 17 U.S.C. 1201 so that it is not a violation, "for the purpose of the diagnosis, maintenance, or repair of ... digital electronic equipment", to circumvent an access control or to make or provide circumvention tools. Letting owners and independent shops fix devices is this key''s subject, so a yea supports it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11387ih/html/BILLS-119hr11387ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cybersecurity') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'cybersecurity', 45, false, 'yea_supports', 'Sec. 2. The new subsection (l) also covers circumventing access controls "for the purpose of conducting cybersecurity research", defined as "good-faith testing, investigation, or correction of a security flaw or vulnerability" done to promote the security of the equipment or its users. Allowing good-faith security research supports cybersecurity, so a yea supports it. Weighted 45, secondary to repair.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11387ih/html/BILLS-119hr11387ih.htm');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note) VALUES
    (m_id, 'massie', 'sponsor', true, TIMESTAMPTZ '2026-12-11T00:00:00Z',
     'https://www.congress.gov/bill/119th-congress/house-bill/11387/cosponsors', 'Lead sponsor. Introduced H.R. 11387 on 2026-12-11 for himself and Rep. Perez.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- H.R. 10221 · 119th · Flock-Off Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10221'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10221', 'Flock-Off Act',
      'Flock-Off Act', 'Prohibits federal agencies and recipients of federal funds from using federal funds to buy, operate, or access automated license plate reader or biometric camera systems or their data, requires federally funded systems to be decommissioned within 180 days, and withholds funds from recipients that violate the ban. Exceptions cover certain border-security cameras within one mile of the border and toll collection. Introduced 2026-09-02 by Rep. Massie and referred to the House Committee on Oversight and Government Reform.', TIMESTAMPTZ '2026-09-02T00:00:00Z', 'massie', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10221', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10221', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10221.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10221ih/html/BILLS-119hr10221ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'privacy_rights') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'privacy_rights', 100, true, 'yea_supports', 'Sec. 2(a) and 2(c). Sec. 2(a) bars federal funds for any "covered camera system", defined in Sec. 2(c)(3) as a device that automatically captures vehicles, license plates, or individuals and extracts biometric data such as facial images, and for access to "any data collected" through such a system. Sec. 2(a)(2) requires federally funded systems to be decommissioned within 180 days. Ending federal funding for automated tracking of people''s movements supports privacy, so a yea supports it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10221ih/html/BILLS-119hr10221ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cut_spending') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'cut_spending', 40, false, 'yea_supports', 'Sec. 2(a)(1) and 2(a)(2)(C). The bill provides that "no Federal funds may be obligated or expended" for covered camera systems, and a recipient that spends federal funds in violation must reimburse the Treasury before it receives further funds. Cutting off a category of federal spending supports cutting spending, so a yea supports it. Weighted 40, secondary to privacy.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10221ih/html/BILLS-119hr10221ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'border_security') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'border_security', 25, false, 'yea_supports', 'Sec. 2(b)(1) (Border exception). The ban does not apply to a covered camera system within 1 mile of the northern or southern border that is operated by U.S. Customs and Border Protection or a partner agency and "used primarily for border security or for the detection or interdiction of unlawful entry, human trafficking, drug trafficking, alien smuggling". The bill keeps border surveillance cameras in place, so a yea supports border security. Weighted 25, an exception rather than the bill''s purpose.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10221ih/html/BILLS-119hr10221ih.htm');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note) VALUES
    (m_id, 'massie', 'sponsor', true, TIMESTAMPTZ '2026-09-02T00:00:00Z',
     'https://www.congress.gov/bill/119th-congress/house-bill/10221/cosponsors', 'Lead sponsor. Introduced H.R. 10221 on 2026-09-02.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- H.R. 8591 · 119th · No Capital Gains Tax on Family Farms Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 8591'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 8591', 'No Capital Gains Tax on Family Farms Act',
      'No Capital Gains Tax on Family Farms Act', 'Amends the Internal Revenue Code to exclude from gross income gain from the sale or exchange of qualified farm property to a qualified family member, with a carryover basis that steps up after a 10-year holding period. Introduced 2026-04-30 by Rep. Massie and referred to the House Committee on Ways and Means.', TIMESTAMPTZ '2026-04-30T00:00:00Z', 'massie', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/8591', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/8591', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr8591.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8591ih/html/BILLS-119hr8591ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lower_taxes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lower_taxes', 100, true, 'yea_supports', 'Sec. 2(a). New IRC Sec. 121A(a): "Gross income shall not include gain from the sale or exchange of qualified farm property to a qualified family member of the taxpayer." Removing capital gains tax on these sales lowers taxes, so a yea supports it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8591ih/html/BILLS-119hr8591ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'rural_ag') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'rural_ag', 60, false, 'yea_supports', 'Sec. 2(a). The exclusion applies only to "qualified farm property", land owned and used as a farm for farming purposes, sold to a spouse, lineal descendant, or other family member, and Sec. 121A(c)(1)(B) delays the basis step-up for 10 years to deter resale to developers. Keeping farmland in family farming supports farms and rural agriculture, so a yea supports it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8591ih/html/BILLS-119hr8591ih.htm');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note) VALUES
    (m_id, 'massie', 'sponsor', true, TIMESTAMPTZ '2026-04-30T00:00:00Z',
     'https://www.congress.gov/bill/119th-congress/house-bill/8591/cosponsors', 'Lead sponsor. Introduced H.R. 8591 on 2026-04-30.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- H.R. 7601 · 119th · No Immunity for Glyphosate Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 7601'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 7601', 'No Immunity for Glyphosate Act',
      'No Immunity for Glyphosate Act', 'Prohibits the use of federal funds to implement the February 18, 2026 executive order on elemental phosphorus and glyphosate-based herbicides, creates a federal civil cause of action for people injured by exposure to them, and provides that manufacturers and sellers are not immune from liability and may not assert a federal contractor defense. Introduced 2026-02-20 by Rep. Massie and referred to the House Judiciary Committee.', TIMESTAMPTZ '2026-02-20T00:00:00Z', 'massie', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/7601', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/7601', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr7601.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7601ih/html/BILLS-119hr7601ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'public_health_vs_chemical_liability') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'public_health_vs_chemical_liability', 100, true, 'yea_supports', 'Sec. 3(a) and 3(e). Sec. 3(a) lets any person who suffers "physical injury, illness, disease, or death caused, in whole or in part, by exposure to elemental phosphorus or a glyphosate-based herbicide" sue the manufacturer or seller, and Sec. 3(e) says "no covered entity shall be immune from civil liability under Federal or State law" notwithstanding Defense Production Act Sec. 707. Preserving injury claims against chemical makers is this key''s subject, so a yea supports it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7601ih/html/BILLS-119hr7601ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pesticide_rules') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'pesticide_rules', 55, false, 'yea_supports', 'Sec. 2 and Sec. 3(f). Sec. 2 bars federal funds to implement the executive order "Promoting the National Defense by Ensuring an Adequate Supply of Elemental Phosphorus and Glyphosate-Based Herbicides", and Sec. 3(f) bars a defense that production was done under that order or the Defense Production Act. Keeping glyphosate makers accountable rather than shielded supports tighter pesticide accountability, so a yea supports it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7601ih/html/BILLS-119hr7601ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'checks_balances') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'checks_balances', 40, false, 'yea_supports', 'Sec. 2. "No Federal funds may be used to implement, administer, or enforce" the February 18, 2026 executive order on phosphorus and glyphosate-based herbicides. Congress using its funding power to block an executive order is a check on executive action, so a yea supports checks and balances. Weighted 40, secondary.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7601ih/html/BILLS-119hr7601ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'states_federal_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'states_federal_power', 35, false, 'yea_supports', 'Sec. 3(i) (Non-Preemption of State Law). "Nothing in this section shall be construed to preempt, displace, or limit any right or remedy available under State law," and Sec. 3(g) preserves existing state-law actions. Leaving state remedies in place supports state authority, so a yea supports it. Weighted 35.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7601ih/html/BILLS-119hr7601ih.htm');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note) VALUES
    (m_id, 'massie', 'sponsor', true, TIMESTAMPTZ '2026-02-20T00:00:00Z',
     'https://www.congress.gov/bill/119th-congress/house-bill/7601/cosponsors', 'Lead sponsor. Introduced H.R. 7601 on 2026-02-20.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- H.R. 5066 · 119th · Safe Students Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 5066'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 5066', 'Safe Students Act',
      'Safe Students Act', 'Repeals the Gun-Free School Zones Act of 1990 and amendments to that Act, striking 18 U.S.C. 922(q) and related definitions and penalty provisions. Introduced 2025-08-29 by Rep. Massie and referred to the House Judiciary Committee.', TIMESTAMPTZ '2025-08-29T00:00:00Z', 'massie', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/5066', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/5066', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr5066.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5066ih/html/BILLS-119hr5066ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gun_rights') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gun_rights', 100, true, 'yea_supports', 'Sec. 2(a). Sec. 2(a) amends 18 U.S.C. 922 "by striking subsection (q)", the federal ban on knowingly possessing a firearm in a school zone, and Sec. 2(b) repeals the Gun-Free School Zones Act of 1990 and removes related penalties. Removing a federal limit on where guns may be carried supports gun rights, so a yea supports it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5066ih/html/BILLS-119hr5066ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'school_safety') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'school_safety', 60, false, 'yea_opposes', 'Sec. 2. The bill repeals the federal gun-free school zone rule. This key scores funding and measures for school safety, including building security; the Bipartisan Safer Communities Act''s school safety provisions are mapped yea_supports on this key. Repealing a school-zone firearm restriction removes a school security measure rather than adding one, so a yea is scored Opposes on this key.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5066ih/html/BILLS-119hr5066ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'states_federal_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'states_federal_power', 50, false, 'yea_supports', 'Sec. 2. Repealing the federal Gun-Free School Zones Act removes a federal rule on firearms near schools, leaving firearms policy at schools to states, localities, and school boards. Returning the choice to states supports state authority, so a yea supports it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5066ih/html/BILLS-119hr5066ih.htm');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note) VALUES
    (m_id, 'massie', 'sponsor', true, TIMESTAMPTZ '2025-08-29T00:00:00Z',
     'https://www.congress.gov/bill/119th-congress/house-bill/5066/cosponsors', 'Lead sponsor. Introduced H.R. 5066 on 2025-08-29.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- H.R. 3795 · 119th · Gold Reserve Transparency Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3795'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 3795', 'Gold Reserve Transparency Act of 2025',
      'Gold Reserve Transparency Act of 2025', 'Directs the Comptroller General to contract with an independent auditor for a full assay, inventory, and audit of U.S. gold reserves, including encumbrances and transactions over the past 50 years and gold in which the Federal Reserve has an interest, every 5 years, and to publish the report. Introduced 2025-06-06 by Rep. Massie and referred to the House Committee on Financial Services.', TIMESTAMPTZ '2025-06-06T00:00:00Z', 'massie', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/3795', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/3795', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr3795.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3795ih/html/BILLS-119hr3795ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'audit_spending') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'audit_spending', 100, true, 'yea_supports', 'Sec. 2(a). The Comptroller General must contract for "a full assay, inventory, and audit of all gold reserves" of the United States, an accounting of encumbrances including leases and swaps, and of sales and purchases over the past 50 years, repeated every 5 years. An independent audit of federal holdings is this key''s subject, so a yea supports it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3795ih/html/BILLS-119hr3795ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', 70, false, 'yea_supports', 'Sec. 2(b) and 2(d). The Comptroller General must "promptly make such report (together with copies of all source materials relied upon) available to the public on the internet", with redactions allowed only for physical security details, and Treasury and the Federal Reserve must provide records "without any redactions". Public disclosure supports transparency, so a yea supports it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3795ih/html/BILLS-119hr3795ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'sound_money') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'sound_money', 45, false, 'yea_supports', 'Sec. 2(a)(5). The audit includes "all gold in which the U.S. Government (including the Board of Governors of the Federal Reserve System or any other Federal agency) presently has a direct or indirect interest", including gold held by the Bank for International Settlements, the IMF, or foreign central banks. Verifying the gold behind the dollar supports sound money, so a yea supports it. Weighted 45.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3795ih/html/BILLS-119hr3795ih.htm');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note) VALUES
    (m_id, 'massie', 'sponsor', true, TIMESTAMPTZ '2025-06-06T00:00:00Z',
     'https://www.congress.gov/bill/119th-congress/house-bill/3795/cosponsors', 'Lead sponsor. Introduced H.R. 3795 on 2025-06-06.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- H.R. 8470 · 119th · Surveillance Accountability Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 8470'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 8470', 'Surveillance Accountability Act',
      'Surveillance Accountability Act', 'Requires a warrant based on probable cause for government searches that significantly impinge on privacy, including access to data held by third parties, bars warrantless collection of biometric data and license plate data in public places, and creates a right of action against federal employees who deprive people of Fourth Amendment rights. Introduced 2026-04-23 by Rep. Massie and referred to the House Judiciary Committee.', TIMESTAMPTZ '2026-04-23T00:00:00Z', 'massie', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/8470', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/8470', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr8470.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8470ih/html/BILLS-119hr8470ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'privacy_rights') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'privacy_rights', 100, true, 'yea_supports', 'Sec. 2(a). New 18 U.S.C. 3119(a)(1): "no search may be conducted without a warrant issued by a neutral and detached magistrate upon probable cause", and Sec. 3119(a)(2) bars the government from accessing "any data, metadata, or personal information held by a third party" without a warrant. Sec. 3119(c) bars warrantless collection of biometric data and license plate data in public places. Requiring warrants supports privacy, so a yea supports it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8470ih/html/BILLS-119hr8470ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'fisa_surveillance') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'fisa_surveillance', 60, false, 'yea_opposes', 'Sec. 2(a). The warrant requirement covers "any non-consensual surveillance, monitoring, or inquiry conducted by a government entity" and third-party data held by telecommunication and internet service providers. This key scores support for government surveillance authority; requiring a warrant for surveillance limits that authority, so a yea is scored Opposes on this key.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8470ih/html/BILLS-119hr8470ih.htm');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note) VALUES
    (m_id, 'massie', 'sponsor', true, TIMESTAMPTZ '2026-04-23T00:00:00Z',
     'https://www.congress.gov/bill/119th-congress/house-bill/8470/cosponsors', 'Lead sponsor. Introduced H.R. 8470 on 2026-04-23.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- Existing measures: Massie's missing sponsor positions on H.R. 1846, H.R. 6508, H.R. 4388
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1846'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'H.R. 1846 (119th) is not on file; sponsor position not added';
  ELSE
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note) VALUES
      (m_id, 'massie', 'sponsor', true, TIMESTAMPTZ '2025-03-05T00:00:00Z',
       'https://www.congress.gov/bill/119th-congress/house-bill/1846/cosponsors', 'Lead sponsor. Introduced H.R. 1846, the Federal Reserve Board Abolition Act, on 2025-03-05.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  END IF;

  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 6508'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'H.R. 6508 (119th) is not on file; sponsor position not added';
  ELSE
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note) VALUES
      (m_id, 'massie', 'sponsor', true, TIMESTAMPTZ '2025-12-09T00:00:00Z',
       'https://www.congress.gov/bill/119th-congress/house-bill/6508/cosponsors', 'Lead sponsor. Introduced H.R. 6508, the NATO Act, on 2025-12-09.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  END IF;

  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 4388'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'H.R. 4388 (119th) is not on file; sponsor position not added';
  ELSE
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note) VALUES
      (m_id, 'massie', 'sponsor', true, TIMESTAMPTZ '2025-07-15T00:00:00Z',
       'https://www.congress.gov/bill/119th-congress/house-bill/4388/cosponsors', 'Lead sponsor. Introduced H.R. 4388, the PREP Repeal Act, on 2025-07-15.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  END IF;
END $$;
