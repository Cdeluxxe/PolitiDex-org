-- ────────────────────────────────────────────────────────────────────────────
-- Batch 10 — H.R. 191 (repeal of the Inflation Reduction Act of 2022), two new keys, three bills
-- ────────────────────────────────────────────────────────────────────────────
-- Owner OK: Dec 9, 2026 (start batch 10: the H.R. 191 matcher fix, a nuclear waste storage key
-- and an immigrant benefit eligibility key). Scoring rule (owner, Dec 9, 2026): a clear supports
-- or opposes side plus a cited section is scored; only incidental mentions with no side are tag-only.
--
-- WHAT IT ADDS.
--   1. Two new keys in dd_issue_keys: nuclear_waste_storage (a child of nuclear_power) and
--      immigrant_benefits.
--   2. Four introduced 119th bills not yet in the Voting Record (vr_measures + vr_measure_issues):
--        H.R. 191    Inflation Reduction Act of 2025 (repeals Public Law 117-169): 11 topics, the sides
--                    of H.R. 5376 (the 2022 act) turned around (lower_taxes turns to Supports).
--        H.R. 6665   Consolidated Interim Storage Facility Restriction Act of 2025: nuclear_waste_storage Opposes.
--        H.R. 10143  Jobs, Not Waste Act of 2026 (Yucca Mountain): nuclear_waste_storage Opposes.
--        H.R. 10225  No Federal Taxpayer-Funded Housing for Illegal Aliens Act of 2026: immigrant_benefits Supports,
--                    housing_support Opposes (owner ruling, Dec 10, 2026).
--   The first key of each bill is primary (weight 100), any other is weight 60.
-- Every measure here is only introduced: it has NO roll call, no vr_positions and no sponsorship
-- rows. No vr_positions, roll call or member vote is written, so no member score moves.
--
-- THE SOURCE. Each direction is read from the introduced text on GovInfo (BILLS-119hr<n>ih), read
-- 2026-12-09; the sections of Public Law 117-169 named for H.R. 191 were checked against its enacted
-- text (GovInfo PLAW-117publ169). source_url is the GovInfo introduced text.
--
-- Idempotent: each block selects its measure first and creates it only when missing; each mapping
-- is guarded by NOT EXISTS.
--
-- pack-generation: derived — every row that lands moves mappingVersion() in
--   netlify/lib/vr-pack.ts, so member packs built on the old mapping retire.

INSERT INTO "dd_issue_keys" ("issue_key") VALUES ('nuclear_waste_storage'), ('immigrant_benefits')
ON CONFLICT ("issue_key") DO NOTHING;

-- H.R. 191 · 119th · Inflation Reduction Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 191'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 191', 'Inflation Reduction Act of 2025',
      'Inflation Reduction Act of 2025', 'Would repeal the Inflation Reduction Act of 2022 and rescind its unobligated funds.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/191', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/191', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr191.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr191ih/html/BILLS-119hr191ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'climate_action') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'climate_action', 100, true,
      'yea_opposes', 'Introduced text: Sec. 2(a) repeals Public Law 117-169 (the Inflation Reduction Act of 2022) in full, and Sec. 2(b) rescinds the unobligated balances of its funds. The repeal ends the clean energy tax credits and energy programs of Title I, Subtitle D (Energy Security), including Sec. 13101 (renewable electricity credit), Sec. 13102 (energy credit) and Sec. 13701 (clean electricity production credit).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr191ih/html/BILLS-119hr191ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'health_drug_prices') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'health_drug_prices', 60, false,
      'yea_opposes', 'Introduced text: Sec. 2(a) repeals Public Law 117-169 (the Inflation Reduction Act of 2022) in full, and Sec. 2(b) rescinds the unobligated balances of its funds. The repeal ends Sec. 11001 (Medicare negotiation of prices for high-priced single-source drugs), Sec. 11201 (Part D redesign, with a yearly out-of-pocket cap) and Sec. 11406 (the Part D insulin cost-sharing cap).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr191ih/html/BILLS-119hr191ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'healthcare_costs') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'healthcare_costs', 60, false,
      'yea_opposes', 'Introduced text: Sec. 2(a) repeals Public Law 117-169 (the Inflation Reduction Act of 2022) in full, and Sec. 2(b) rescinds the unobligated balances of its funds. The repeal ends Sec. 12001, which extends the expanded premium tax credit for health plan buyers through 2025.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr191ih/html/BILLS-119hr191ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'aca_subsidies') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'aca_subsidies', 60, false,
      'yea_opposes', 'Introduced text: Sec. 2(a) repeals Public Law 117-169 (the Inflation Reduction Act of 2022) in full, and Sec. 2(b) rescinds the unobligated balances of its funds. The repeal ends Sec. 12001, which extends the expanded Affordable Care Act premium tax credit through 2025, including for households above 400% of the poverty line.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr191ih/html/BILLS-119hr191ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'insulin_costs') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'insulin_costs', 60, false,
      'yea_opposes', 'Introduced text: Sec. 2(a) repeals Public Law 117-169 (the Inflation Reduction Act of 2022) in full, and Sec. 2(b) rescinds the unobligated balances of its funds. The repeal ends Sec. 11406, which caps what Medicare Part D patients pay for covered insulin.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr191ih/html/BILLS-119hr191ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'econ_corp_account') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'econ_corp_account', 60, false,
      'yea_opposes', 'Introduced text: Sec. 2(a) repeals Public Law 117-169 (the Inflation Reduction Act of 2022) in full, and Sec. 2(b) rescinds the unobligated balances of its funds. The repeal ends Sec. 10101 (15% corporate alternative minimum tax on corporations above $1 billion in income) and Sec. 10201 (1% excise tax on stock buybacks).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr191ih/html/BILLS-119hr191ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'lower_taxes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'lower_taxes', 60, false,
      'yea_supports', 'Introduced text: Sec. 2(a) repeals Public Law 117-169 (the Inflation Reduction Act of 2022) in full, and Sec. 2(b) rescinds the unobligated balances of its funds. The repeal ends the corporate minimum tax in Sec. 10101 and the buyback excise tax in Sec. 10201. It also ends the act''s energy and vehicle tax credits, so the tax effect runs both ways (close call).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr191ih/html/BILLS-119hr191ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'energy_production', 60, false,
      'yea_opposes', 'Introduced text: Sec. 2(a) repeals Public Law 117-169 (the Inflation Reduction Act of 2022) in full, and Sec. 2(b) rescinds the unobligated balances of its funds. The repeal ends Sec. 50264 (requires Gulf of Mexico Lease Sale 257 and later lease sales) and Sec. 50265 (ties new wind and solar rights-of-way to holding oil and gas lease sales). It also ends the higher royalty rates in Secs. 50262 and 50263, so the effect runs both ways (close call).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr191ih/html/BILLS-119hr191ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'national_debt') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'national_debt', 60, false,
      'yea_opposes', 'Introduced text: Sec. 2(a) repeals Public Law 117-169 (the Inflation Reduction Act of 2022) in full, and Sec. 2(b) rescinds the unobligated balances of its funds. The repeal ends Title I, Subtitle A, captioned "Deficit Reduction," which holds the corporate minimum tax (Sec. 10101), the buyback excise tax (Sec. 10201) and IRS funding (Sec. 10301). The act''s net budget effect is contested (close call).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr191ih/html/BILLS-119hr191ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'irs_funding') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'irs_funding', 60, false,
      'yea_opposes', 'Introduced text: Sec. 2(a) repeals Public Law 117-169 (the Inflation Reduction Act of 2022) in full, and Sec. 2(b) rescinds the unobligated balances of its funds. The repeal ends Sec. 10301, "Enhancement of Internal Revenue Service Resources," which appropriates money for IRS enforcement, operations, business systems and taxpayer services, and Sec. 2(b) takes back what is unobligated.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr191ih/html/BILLS-119hr191ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'ev_mandates') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'ev_mandates', 60, false,
      'yea_opposes', 'Introduced text: Sec. 2(a) repeals Public Law 117-169 (the Inflation Reduction Act of 2022) in full, and Sec. 2(b) rescinds the unobligated balances of its funds. The repeal ends Sec. 13401, "Clean vehicle credit," the tax credit for buying a new electric car or truck.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr191ih/html/BILLS-119hr191ih.htm');
  END IF;
END $$;

-- H.R. 6665 · 119th · Consolidated Interim Storage Facility Restriction Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 6665'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 6665', 'Consolidated Interim Storage Facility Restriction Act of 2025',
      'Consolidated Interim Storage Facility Restriction Act of 2025', 'Would bar the Nuclear Regulatory Commission from licensing private spent-fuel storage away from reactors and cancel current licenses.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/6665', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/6665', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr6665.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6665ih/html/BILLS-119hr6665ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'nuclear_waste_storage') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'nuclear_waste_storage', 100, true,
      'yea_opposes', 'Introduced text: Sec. 2(c) bars the Nuclear Regulatory Commission from licensing interim storage of spent nuclear fuel or high-level waste anywhere except a reactor site or a federally owned facility, and long-term storage or disposal anywhere except a federally owned repository. Sec. 2(d) makes current licenses of that kind null and void.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6665ih/html/BILLS-119hr6665ih.htm');
  END IF;
END $$;

-- H.R. 10143 · 119th · Jobs, Not Waste Act of 2026
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10143'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10143', 'Jobs, Not Waste Act of 2026',
      'Jobs, Not Waste Act of 2026', 'Would end the Yucca Mountain licensing proceeding and bar the Energy Department from considering the site again.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10143', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10143', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10143.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10143ih/html/BILLS-119hr10143ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'nuclear_waste_storage') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'nuclear_waste_storage', 100, true,
      'yea_opposes', 'Introduced text: Sec. 3(a) repeals Sec. 160 of the Nuclear Waste Policy Act and Public Law 107-200. Sec. 3(b) withdraws the Energy Department''s construction application and ends the Nuclear Regulatory Commission''s licensing proceeding for a repository at Yucca Mountain. Sec. 3(c) bars the Department from considering the site again. Sec. 4 asks for a study of other uses of the site and takes no side.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10143ih/html/BILLS-119hr10143ih.htm');
  END IF;
END $$;

-- H.R. 10225 · 119th · No Federal Taxpayer-Funded Housing for Illegal Aliens Act of 2026
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10225'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10225', 'No Federal Taxpayer-Funded Housing for Illegal Aliens Act of 2026',
      'No Federal Taxpayer-Funded Housing for Illegal Aliens Act of 2026', 'Would bar federal money for housing help, such as rental aid and vouchers, to people unlawfully present in the U.S.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10225', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10225', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10225.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10225ih/html/BILLS-119hr10225ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'immigrant_benefits') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'immigrant_benefits', 100, true,
      'yea_supports', 'Introduced text: Sec. 2(a) bars use of Federal funds to give covered housing assistance (rental aid, vouchers, mortgage help, utility help, hotel or motel stays and housing services, listed in Sec. 2(d)) to an alien unlawfully present in the United States. Sec. 2(c) has agencies enforce it with recipient certification, monitoring, civil penalties or periods of ineligibility. Sec. 2(b) excepts immigration and criminal law enforcement.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10225ih/html/BILLS-119hr10225ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'housing_support') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'housing_support', 60, false,
      'yea_opposes', 'Introduced text: Sec. 2(a) bars use of Federal funds to provide covered housing assistance, which Sec. 2(d) lists as rental aid, security deposits, housing vouchers, mortgage assistance, utility help, hotel or motel stays and emergency, temporary or permanent housing, to an alien unlawfully present in the United States. This key''s support side is funding affordable housing and housing assistance for renters, so narrowing who can get that aid is an Oppose. The bill does not change funding for citizens or lawful residents.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10225ih/html/BILLS-119hr10225ih.htm');
  END IF;
END $$;
