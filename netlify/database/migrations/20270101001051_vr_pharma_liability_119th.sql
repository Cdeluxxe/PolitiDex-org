-- 20270101001051_vr_pharma_liability_119th.sql
-- pack-generation: derived
-- Drug & Vaccine Liability topic key (pharma_liability) and six 119th Congress
-- introduced bills on PREP Act immunity, the 1986 VICP civil-lawsuit bar,
-- COVID-19 vaccine manufacturer immunity, and FDA-approved product liability.
-- No weights: each separate provision row counts 1 on its topic.
-- None of these six 119th Congress bills has had a floor roll-call vote yet.

INSERT INTO "dd_issue_keys" ("issue_key") VALUES ('pharma_liability')
ON CONFLICT ("issue_key") DO NOTHING;

-- H.R. 4388 · 119th · PREP Repeal Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE congress = 119 AND chamber = 'house' AND number = 'H.R. 4388' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 4388', 'PREP Repeal Act',
      'PREP Repeal Act (H.R. 4388)', 'Repeals sections 319F-3 and 319F-4 of the Public Health Service Act (the PREP Act liability shield and Covered Countermeasure Process Fund) and preserves civil remedies under Federal and State law for injuries from drugs, devices, biologics, or covered countermeasures.', DATE '2025-07-15', 'introduced', 'https://www.congress.gov/bill/119th-congress/house-bill/4388', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/4388', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr4388.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4388ih/html/BILLS-119hr4388ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Repeal PREP Act liability shield and countermeasure fund (Sec. 3)') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Repeal PREP Act liability shield and countermeasure fund (Sec. 3)', 'Sec. 3: Sec. 3(a)-(b) repeals sections 319F-3 and 319F-4 of the Public Health Service Act (42 U.S.C. 247d-6d, 247d-6e), ending federal liability immunity for covered pandemic countermeasures and rescinding unobligated balances in the Covered Countermeasure Process Fund.', 'pharma_liability', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4388ih/html/BILLS-119hr4388ih.htm', 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Preserve civil remedies for drug, device, and countermeasure injuries (Sec. 4)') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Preserve civil remedies for drug, device, and countermeasure injuries (Sec. 4)', 'Sec. 4: Sec. 4 provides that nothing in the Act limits any person from pursuing civil remedies under Federal or State law for injury or harm arising from the development, administration, or distribution of any drug, device, biological product, or covered countermeasure.', 'pharma_liability', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4388ih/html/BILLS-119hr4388ih.htm', 110);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pharma_liability' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'pharma_liability', 'yea_supports', 'Sec. 3. Sec. 3(a)-(b) repeals sections 319F-3 and 319F-4 of the Public Health Service Act (42 U.S.C. 247d-6d, 247d-6e), ending federal liability immunity for covered pandemic countermeasures and rescinding unobligated balances in the Covered Countermeasure Process Fund. Repealing the PREP Act shield ends federal lawsuit immunity for pandemic drug and vaccine makers, so it is scored Supports. Introduced July 15, 2025 and referred to House Energy and Commerce; no floor vote yet. Sec. 4. Sec. 4 provides that nothing in the Act limits any person from pursuing civil remedies under Federal or State law for injury or harm arising from the development, administration, or distribution of any drug, device, biological product, or covered countermeasure. Explicitly protecting federal and state civil remedies for injured patients strengthens accountability against pharmaceutical and device makers, so it is scored Supports.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4388ih/html/BILLS-119hr4388ih.htm');
  END IF;
END $$;

-- S. 3853 · 119th · End the Vaccine Carveout Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE congress = 119 AND chamber = 'senate' AND number = 'S. 3853' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 3853', 'End the Vaccine Carveout Act',
      'End the Vaccine Carveout Act (S. 3853)', 'Amends the Public Health Service Act to end the 1986 National Vaccine Injury Compensation Program civil-lawsuit bar against vaccine manufacturers and excludes COVID-19 vaccines from PREP Act covered-countermeasure immunity.', DATE '2026-02-11', 'introduced', 'https://www.congress.gov/bill/119th-congress/senate-bill/3853', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/3853', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s3853.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s3853is/html/BILLS-119s3853is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'End 1986 VICP civil-lawsuit bar against vaccine makers (Sec. 2(a))') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'End 1986 VICP civil-lawsuit bar against vaccine makers (Sec. 2(a))', 'Sec. 2(a): Sec. 2(a) amends section 2111 and repeals sections 2121(a), 2122, and 2123 of the Public Health Service Act (42 U.S.C. 300aa-11, 300aa-21 to 300aa-23), allowing individuals injured by vaccines to bring direct civil lawsuits in State or Federal court against vaccine manufacturers or administrators without first exhausting the VICP.', 'pharma_liability', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119s3853is/html/BILLS-119s3853is.htm', 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Exclude COVID-19 vaccines from PREP Act immunity (Sec. 2(b))') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Exclude COVID-19 vaccines from PREP Act immunity (Sec. 2(b))', 'Sec. 2(b): Sec. 2(b) amends section 319F-3(i)(1) of the Public Health Service Act (42 U.S.C. 247d-6d(i)(1)) to exclude COVID-19 vaccines from the definition of a covered countermeasure under the PREP Act.', 'pharma_liability', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119s3853is/html/BILLS-119s3853is.htm', 110);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pharma_liability' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'pharma_liability', 'yea_supports', 'Sec. 2(a). Sec. 2(a) amends section 2111 and repeals sections 2121(a), 2122, and 2123 of the Public Health Service Act (42 U.S.C. 300aa-11, 300aa-21 to 300aa-23), allowing individuals injured by vaccines to bring direct civil lawsuits in State or Federal court against vaccine manufacturers or administrators without first exhausting the VICP. Repealing the 1986 civil-lawsuit shield restores direct court access against vaccine manufacturers, so it is scored Supports. Introduced Feb 11, 2026 and referred to Senate HELP; no floor vote yet. Sec. 2(b). Sec. 2(b) amends section 319F-3(i)(1) of the Public Health Service Act (42 U.S.C. 247d-6d(i)(1)) to exclude COVID-19 vaccines from the definition of a covered countermeasure under the PREP Act. Removing COVID-19 vaccines from PREP Act covered-countermeasure status ends federal lawsuit immunity for those vaccines, so it is scored Supports.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3853is/html/BILLS-119s3853is.htm');
  END IF;
END $$;

-- H.R. 4668 · 119th · End the Vaccine Carveout Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE congress = 119 AND chamber = 'house' AND number = 'H.R. 4668' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 4668', 'End the Vaccine Carveout Act',
      'End the Vaccine Carveout Act (H.R. 4668)', 'House companion to S. 3853; ends the 1986 National Vaccine Injury Compensation Program civil-lawsuit bar against vaccine manufacturers and excludes COVID-19 vaccines from PREP Act covered-countermeasure immunity.', DATE '2025-07-23', 'introduced', 'https://www.congress.gov/bill/119th-congress/house-bill/4668', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/4668', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr4668.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4668ih/html/BILLS-119hr4668ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'End 1986 VICP civil-lawsuit bar against vaccine makers (Sec. 2(a))') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'End 1986 VICP civil-lawsuit bar against vaccine makers (Sec. 2(a))', 'Sec. 2(a): Sec. 2(a) amends section 2111 and repeals sections 2121(a), 2122, and 2123 of the Public Health Service Act (42 U.S.C. 300aa-11, 300aa-21 to 300aa-23), allowing individuals injured by vaccines to sue vaccine manufacturers or administrators directly in State or Federal court.', 'pharma_liability', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4668ih/html/BILLS-119hr4668ih.htm', 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Exclude COVID-19 vaccines from PREP Act immunity (Sec. 2(b))') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Exclude COVID-19 vaccines from PREP Act immunity (Sec. 2(b))', 'Sec. 2(b): Sec. 2(b) amends section 319F-3(i)(1) of the Public Health Service Act (42 U.S.C. 247d-6d(i)(1)) to exclude COVID-19 vaccines from the PREP Act definition of a covered countermeasure.', 'pharma_liability', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4668ih/html/BILLS-119hr4668ih.htm', 110);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pharma_liability' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'pharma_liability', 'yea_supports', 'Sec. 2(a). Sec. 2(a) amends section 2111 and repeals sections 2121(a), 2122, and 2123 of the Public Health Service Act (42 U.S.C. 300aa-11, 300aa-21 to 300aa-23), allowing individuals injured by vaccines to sue vaccine manufacturers or administrators directly in State or Federal court. Ending the 1986 VICP liability shield lets injured patients sue vaccine manufacturers in court, so it is scored Supports. Introduced July 23, 2025 and referred to House Energy and Commerce; no floor vote yet. Sec. 2(b). Sec. 2(b) amends section 319F-3(i)(1) of the Public Health Service Act (42 U.S.C. 247d-6d(i)(1)) to exclude COVID-19 vaccines from the PREP Act definition of a covered countermeasure. Removing COVID-19 vaccines from PREP Act immunity ends their federal lawsuit shield, so it is scored Supports.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4668ih/html/BILLS-119hr4668ih.htm');
  END IF;
END $$;

-- H.R. 1432 · 119th · LIABLE Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE congress = 119 AND chamber = 'house' AND number = 'H.R. 1432' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1432', 'LIABLE Act',
      'LIABLE Act (H.R. 1432)', 'Prohibits any Federal law, including the PREP Act and the 1986 National Childhood Vaccine Injury Act, from making COVID-19 vaccine manufacturers immune from suit or limiting their liability for vaccine-related losses.', DATE '2025-02-18', 'introduced', 'https://www.congress.gov/bill/119th-congress/house-bill/1432', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1432', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1432.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1432ih/html/BILLS-119hr1432ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Bar federal lawsuit immunity for COVID-19 vaccine makers (Sec. 2)') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Bar federal lawsuit immunity for COVID-19 vaccine makers (Sec. 2)', 'Sec. 2: Sec. 2(a)-(e) prohibits any Federal law, including sections 319F-3, 2111, and 2122 of the Public Health Service Act (42 U.S.C. 247d-6d, 300aa-11, 300aa-22), from making COVID-19 vaccine manufacturers immune from suit or limiting their liability, retroactively and without barring CICP or VICP claims.', 'pharma_liability', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1432ih/html/BILLS-119hr1432ih.htm', 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pharma_liability' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'pharma_liability', 'yea_supports', 'Sec. 2. Sec. 2(a)-(e) prohibits any Federal law, including sections 319F-3, 2111, and 2122 of the Public Health Service Act (42 U.S.C. 247d-6d, 300aa-11, 300aa-22), from making COVID-19 vaccine manufacturers immune from suit or limiting their liability, retroactively and without barring CICP or VICP claims. Stripping federal lawsuit immunity from COVID-19 vaccine manufacturers restores civil court accountability, so it is scored Supports. Introduced Feb 18, 2025 and referred to House Judiciary; no floor vote yet.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1432ih/html/BILLS-119hr1432ih.htm');
  END IF;
END $$;

-- H.R. 9672 · 119th · Vaccine Injury Compensation Modernization Act of 2026
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE congress = 119 AND chamber = 'house' AND number = 'H.R. 9672' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9672', 'Vaccine Injury Compensation Modernization Act of 2026',
      'VICP Modernization Act (H.R. 9672)', 'Updates the National Vaccine Injury Compensation Program by raising death and pain-and-suffering caps to $600,000, extending the filing deadline to 5 years, and adding COVID-19 vaccines to the VICP table, while explicitly preserving PREP Act section 319F-3 liability protections.', DATE '2026-07-14', 'introduced', 'https://www.congress.gov/bill/119th-congress/house-bill/9672', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9672', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9672.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9672ih/html/BILLS-119hr9672ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Preserve PREP Act liability shield for COVID-19 vaccines (Sec. 3(d))') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Preserve PREP Act liability shield for COVID-19 vaccines (Sec. 3(d))', 'Sec. 3(d): Sec. 3(d) provides that nothing in the Act limits section 319F-3 of the Public Health Service Act (42 U.S.C. 247d-6d) and keeps any civil action over a COVID-19 vaccine that was a covered countermeasure subject to PREP Act restrictions even if the claimant files and withdraws a VICP petition.', 'pharma_liability', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9672ih/html/BILLS-119hr9672ih.htm', 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pharma_liability' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'pharma_liability', 'yea_opposes', 'Sec. 3(d). Sec. 3(d) provides that nothing in the Act limits section 319F-3 of the Public Health Service Act (42 U.S.C. 247d-6d) and keeps any civil action over a COVID-19 vaccine that was a covered countermeasure subject to PREP Act restrictions even if the claimant files and withdraws a VICP petition. Explicitly preserving PREP Act lawsuit immunity keeps the federal liability shield intact rather than restoring direct civil lawsuits, so it is scored Opposes. Introduced July 14, 2026 and referred to House Energy and Commerce and Ways and Means; no floor vote yet.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9672ih/html/BILLS-119hr9672ih.htm');
  END IF;
END $$;

-- H.R. 8840 · 119th · Fair Care Act of 2026
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE congress = 119 AND chamber = 'house' AND number = 'H.R. 8840' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 8840', 'Fair Care Act of 2026',
      'Fair Care Act of 2026 (H.R. 8840)', 'Comprehensive health care bill whose tort provisions cap noneconomic damages in health care lawsuits at $250,000 (Sec. 383) and shield prescribers and dispensers of FDA-approved medical products from product-liability lawsuits (Sec. 386).', DATE '2026-05-14', 'introduced', 'https://www.congress.gov/bill/119th-congress/house-bill/8840', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/8840', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr8840.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8840ih/html/BILLS-119hr8840ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Shield prescribers and dispensers of FDA-approved products from product-liability suits (Sec. 386)') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Shield prescribers and dispensers of FDA-approved products from product-liability suits (Sec. 386)', 'Sec. 386: Sec. 386 bars naming any health care provider who prescribes or dispenses an FDA-approved, licensed, or cleared medical product as a party to a product-liability lawsuit or holding them liable in a class action against the manufacturer, distributor, or seller.', 'pharma_liability', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8840ih/html/BILLS-119hr8840ih.htm', 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Cap noneconomic damages in health care lawsuits at $250,000 (Sec. 383)') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Cap noneconomic damages in health care lawsuits at $250,000 (Sec. 383)', 'Sec. 383: Sec. 383(b) caps noneconomic damages in any health care lawsuit at $250,000 regardless of the number of parties or separate claims.', 'pharma_liability', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8840ih/html/BILLS-119hr8840ih.htm', 110);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pharma_liability' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)
    VALUES (m_id, 'pharma_liability', 'yea_opposes', 'Sec. 386. Sec. 386 bars naming any health care provider who prescribes or dispenses an FDA-approved, licensed, or cleared medical product as a party to a product-liability lawsuit or holding them liable in a class action against the manufacturer, distributor, or seller. Adding a federal product-liability shield for prescribers and dispensers of FDA-approved drugs and devices expands medical-product lawsuit immunity, so it is scored Opposes. Introduced May 14, 2026; no floor vote yet. Sec. 383. Sec. 383(b) caps noneconomic damages in any health care lawsuit at $250,000 regardless of the number of parties or separate claims. Imposing a federal $250,000 cap on noneconomic damages limits patient recovery in medical-injury lawsuits, so it is scored Opposes.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8840ih/html/BILLS-119hr8840ih.htm');
  END IF;
END $$;
