-- ─────────────────────────────────────────────────────────────────────────────
-- Provision weights — vr_measure_provisions.weight_level / weight_reason / removed
-- ─────────────────────────────────────────────────────────────────────────────
-- Approved by the owner Dec 9, 2026. Each provision row gets a level for how
-- strongly it pushes on its topic: 0 neutral (tag-only), 1 minor, 2 standard,
-- 4 major. Minor = a clear side with a small effect (a pilot, a short extension, a
-- sense of Congress with a position). Standard = a real change for a limited group
-- or area. Major = a broad change in rights or rules, or more than $1 billion per
-- CBO. A bill's weight on a topic is the sum of its live (not removed, level > 0)
-- provisions on that topic and direction, with no per-bill cap. A scored mapping
-- with no leveled provision counts at the standard default (2). Read by
-- netlify/lib/vr-provision-weights.ts.
--
-- `removed` marks a provision struck before passage. It is shown as removed and
-- never scored. The three H.R. 7567 pesticide rows that said "(removed)" only in
-- their text get the real flag here.
--
-- GENERATED from db/vr-provision-weights.json by
-- scripts/gen-provision-weights-migration.mjs. Edit the JSON and regenerate.
--
-- MERGE ORDER: Netlify DB rejects an out-of-order migration. This number sorts
-- after 20270101001000..001004. If a lower-numbered open migration has not merged
-- when this one does, renumber that one first.

ALTER TABLE "vr_measure_provisions" ADD COLUMN "weight_level" integer;--> statement-breakpoint
ALTER TABLE "vr_measure_provisions" ADD COLUMN "weight_reason" text;--> statement-breakpoint
ALTER TABLE "vr_measure_provisions" ADD COLUMN "removed" boolean DEFAULT false NOT NULL;--> statement-breakpoint

DO $$
DECLARE
  m_hr1 integer;
  CBO_61570 text := 'https://www.cbo.gov/publication/61570';
  n integer := 0;
  k integer;
BEGIN
  SELECT id INTO m_hr1 FROM vr_measures
   WHERE number = 'H.R. 1' AND congress = 119 AND chamber = 'house' LIMIT 1;
  IF m_hr1 IS NULL THEN
    SELECT id INTO m_hr1 FROM vr_measures WHERE number = 'H.R. 1' AND congress = 119 LIMIT 1;
  END IF;

  -- 118 H.R. 82 · Repeal the Windfall Elimination Provision (WEP) → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Ends the WEP benefit cut for all affected retirees; CBO put the repeal at about $196 billion over ten years.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 118 AND number = 'H.R. 82') AND label = 'Repeal the Windfall Elimination Provision (WEP)';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 118 H.R. 82 · Repeal the Government Pension Offset (GPO) → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Ends the GPO spousal and survivor benefit cut nationwide; part of the same CBO estimate of about $196 billion.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 118 AND number = 'H.R. 82') AND label = 'Repeal the Government Pension Offset (GPO)';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 118 H.R. 82 · Retroactive to January 2024 → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'One-time back payments to the retirees the repeal covers.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 118 AND number = 'H.R. 82') AND label = 'Retroactive to January 2024';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 118 H.R. 82 · Adds to the federal deficit → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'CBO estimate: adds about $196 billion to deficits over ten years.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 118 AND number = 'H.R. 82') AND label = 'Adds to the federal deficit';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.Con.Res. 14 · Tax-cut reconciliation room → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'A budget resolution sets instructions for later bills; it does not change tax law by itself.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.Con.Res. 14') AND label = 'Tax-cut reconciliation room';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.Con.Res. 14 · Spending-cut instructions → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'A budget resolution sets spending-cut instructions; it does not cut a program by itself.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.Con.Res. 14') AND label = 'Spending-cut instructions';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.Con.Res. 14 · Debt-limit increase instruction → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'A budget resolution instruction to raise the debt limit later; it does not raise it by itself.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.Con.Res. 14') AND label = 'Debt-limit increase instruction';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.Con.Res. 14 · Border & defense funding room → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'A budget resolution reserves room for border and defense money; it does not spend it by itself.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.Con.Res. 14') AND label = 'Border & defense funding room';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1 · Permanent 2017 tax cuts → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Makes the 2017 income-tax rates permanent for nearly all filers.'
   WHERE measure_id = m_hr1 AND label = 'Permanent 2017 tax cuts';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1 · Child tax credit increase → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Raises the child tax credit to $2,200 for every qualifying child.'
   WHERE measure_id = m_hr1 AND label = 'Child tax credit increase';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1 · Medicaid spending cut → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Broad cut to federal Medicaid spending with new work and eligibility rules.'
   WHERE measure_id = m_hr1 AND label = 'Medicaid spending cut';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1 · SNAP food-aid changes → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'New SNAP work rules for adults up to age 65 and narrower eligibility.'
   WHERE measure_id = m_hr1 AND label = 'SNAP food-aid changes';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1 · Border & immigration enforcement → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Major new money for border security, detention and removal.'
   WHERE measure_id = m_hr1 AND label = 'Border & immigration enforcement';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1 · Clean-energy credit rollback → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Phases out and repeals the 2022 clean-energy and electric-vehicle tax credits.'
   WHERE measure_id = m_hr1 AND label = 'Clean-energy credit rollback';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1 · Onshore oil and gas leasing → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Requires regular onshore oil and gas lease sales on federal land and lowers royalty rates.'
   WHERE measure_id = m_hr1 AND label = 'Onshore oil and gas leasing';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1 · Deficit impact → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'CBO estimate, not bill text: CBO projects the law adds $3.4 trillion to deficits over 2025–2034.',
         description = 'CBO estimate, not bill text: CBO projects the law adds $3.4 trillion to federal deficits over 2025–2034 (net, relative to its January 2025 baseline).',
         source_url = CBO_61570
   WHERE measure_id = m_hr1 AND label = 'Deficit impact';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1 · Student-loan overhaul → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Ends several income-driven repayment plans and caps graduate borrowing for all new borrowers.'
   WHERE measure_id = m_hr1 AND label = 'Student-loan overhaul';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1 · Defense increase → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Large increase in defense spending.'
   WHERE measure_id = m_hr1 AND label = 'Defense increase';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1 · K-12 scholarship tax credit → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Creates a new nationwide tax credit for private-school scholarship gifts.'
   WHERE measure_id = m_hr1 AND label = 'K-12 scholarship tax credit';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1 · SALT deduction cap increase → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Raises the SALT deduction cap for filers nationwide.'
   WHERE measure_id = m_hr1 AND label = 'SALT deduction cap increase';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1 · Debt-limit increase → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Sec. 72001 raises the federal debt limit by $5 trillion, a broad change to how much the government may borrow.'
   WHERE measure_id = m_hr1 AND label = 'Debt-limit increase';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1 · SNAP cost shift to States → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Sec. 10105 and 10106 shift part of SNAP benefit and admin costs to every State.'
   WHERE measure_id = m_hr1 AND label = 'SNAP cost shift to States';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1 · Farm safety net and crop insurance → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Raises reference prices, adds base acres and raises crop-insurance support.'
   WHERE measure_id = m_hr1 AND label = 'Farm safety net and crop insurance';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1 · Arctic refuge and NPR-A lease sales → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Requires lease sales in two limited areas, the Arctic refuge coastal plain and NPR-A, and rescinds some conservation funds.'
   WHERE measure_id = m_hr1 AND label = 'Arctic refuge and NPR-A lease sales';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1 · Child care credits → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Expands three national child-care tax credits for families and employers.'
   WHERE measure_id = m_hr1 AND label = 'Child care credits';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1 · Orphan drug negotiation exclusion → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Widens the Medicare price-negotiation exclusion for a limited group of rare-disease drugs.'
   WHERE measure_id = m_hr1 AND label = 'Orphan drug negotiation exclusion';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1 · Medicaid funds to abortion providers → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'One-year Medicaid funding bar for a limited group of providers.'
   WHERE measure_id = m_hr1 AND label = 'Medicaid funds to abortion providers';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1 · Low-income housing tax credit → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Raises State low-income housing credit ceilings by 12 percent; a real change for one program.'
   WHERE measure_id = m_hr1 AND label = 'Low-income housing tax credit';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1 · CFPB funding cap → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Cuts the funding cap for one agency, the CFPB, from 12 to 6.5 percent.'
   WHERE measure_id = m_hr1 AND label = 'CFPB funding cap';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1 · 1099 reporting thresholds → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Raises 1099 reporting thresholds for payees and payment apps.'
   WHERE measure_id = m_hr1 AND label = '1099 reporting thresholds';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1 · Paid environmental review deadlines → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'An optional fee path for faster environmental reviews.'
   WHERE measure_id = m_hr1 AND label = 'Paid environmental review deadlines';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1 · Reclamation water storage → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = '$1 billion for Bureau of Reclamation water storage, a limited program.'
   WHERE measure_id = m_hr1 AND label = 'Reclamation water storage';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1048 · Lower foreign-gift reporting threshold → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Lowers the foreign-gift reporting threshold for colleges, to $0 for four named countries.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 1048') AND label = 'Lower foreign-gift reporting threshold';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1048 · Individual faculty and staff disclosure → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'New foreign-gift disclosure duty for faculty and staff at covered colleges.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 1048') AND label = 'Individual faculty and staff disclosure';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1048 · Endowment-investment transparency → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'New endowment disclosure duty for a limited group of large private colleges.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 1048') AND label = 'Endowment-investment transparency';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1048 · Enforcement via fines and Title IV → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Fines and possible loss of student-aid eligibility for colleges that do not comply.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 1048') AND label = 'Enforcement via fines and Title IV';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1526 · Bar on universal (nationwide) injunctions → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Bars district courts from nationwide injunctions, a broad change to what courts may do.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 1526') AND label = 'Bar on universal (nationwide) injunctions';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1526 · Three-judge panel for multi-state suits → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Sends multi-state suits to a three-judge panel, a narrower set of cases.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 1526') AND label = 'Three-judge panel for multi-state suits';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1919 · Bar on a Federal Reserve CBDC → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Bars the Federal Reserve from issuing a digital dollar without Congress, a nationwide rule.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 1919') AND label = 'Bar on a Federal Reserve CBDC';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1919 · No direct Fed accounts for individuals → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Bars Fed accounts for individuals.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 1919') AND label = 'No direct Fed accounts for individuals';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1919 · Congressional authorization required → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Reserves the digital-dollar decision to Congress.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 1919') AND label = 'Congressional authorization required';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1949 · End DOE approval for gas import/export → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Ends separate DOE approval of gas imports and exports, a change for one industry.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 1949') AND label = 'End DOE approval for gas import/export';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1949 · FERC authority over LNG terminals → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Gives FERC siting authority over LNG terminals.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 1949') AND label = 'FERC authority over LNG terminals';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1949 · Exports deemed in the public interest → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Treats gas exports as in the public interest for approval.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 1949') AND label = 'Exports deemed in the public interest';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1968 · Full-year government funding → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Funds the whole federal government for the rest of the fiscal year.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 1968') AND label = 'Full-year government funding';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1968 · Defense funding increase → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Raises defense funding over the prior year; the row does not give a CBO amount.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 1968') AND label = 'Defense funding increase';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 1968 · Non-defense spending restraint → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Holds down or trims non-defense spending; the row does not give a CBO amount.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 1968') AND label = 'Non-defense spending restraint';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 22 · Documentary proof-of-citizenship requirement → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Requires documentary proof of citizenship to register for federal elections nationwide.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 22') AND label = 'Documentary proof-of-citizenship requirement';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 22 · In-person documentation → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Requires citizenship documents, generally in person, to register or update registration nationwide.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 22') AND label = 'In-person documentation';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 22 · Duties & penalties for election officials → neutral
  UPDATE vr_measure_provisions
     SET weight_level = 0,
         weight_reason = 'No topic key on this row, so it is shown but not scored.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 22') AND label = 'Duties & penalties for election officials';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 22 · Access impact → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'The same nationwide document rule, read for its effect on registering to vote.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 22') AND label = 'Access impact';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 2483 · Prevention programs → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Reauthorizes prevention and opioid-response grants through FY2030.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 2483') AND label = 'Prevention programs';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 2483 · Treatment access → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Widens addiction-treatment access through Medicare and Medicaid.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 2483') AND label = 'Treatment access';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 2483 · Recovery services → minor
  UPDATE vr_measure_provisions
     SET weight_level = 1,
         weight_reason = 'Funds recovery programs for a small group, including pregnant and postpartum women.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 2483') AND label = 'Recovery services';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 2483 · Overdose-reversal & first responders → minor
  UPDATE vr_measure_provisions
     SET weight_level = 1,
         weight_reason = 'Funds overdose-reversal training.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 2483') AND label = 'Overdose-reversal & first responders';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 26 · Bar on a federal fracking moratorium → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Bars a presidential fracking moratorium without Congress.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 26') AND label = 'Bar on a federal fracking moratorium';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 26 · State primacy over fracking → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Affirms State authority over fracking rules.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 26') AND label = 'State primacy over fracking';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 276 · Rename the Gulf of Mexico → minor
  UPDATE vr_measure_provisions
     SET weight_level = 1,
         weight_reason = 'Renames a body of water in federal use; a small, mostly symbolic effect.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 276') AND label = 'Rename the Gulf of Mexico';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 276 · Update federal maps and documents → minor
  UPDATE vr_measure_provisions
     SET weight_level = 1,
         weight_reason = 'Updates federal maps and documents within 180 days.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 276') AND label = 'Update federal maps and documents';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 276 · Codify the executive order → minor
  UPDATE vr_measure_provisions
     SET weight_level = 1,
         weight_reason = 'Writes the renaming order into law.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 276') AND label = 'Codify the executive order';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 29 · Mandatory detention for covered offenses → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Requires detention of immigrants here unlawfully who are arrested or charged with listed crimes, a broad rule change.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 29') AND label = 'Mandatory detention for covered offenses';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 29 · State standing to sue the federal government → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Gives every State a new right to sue the federal government over immigration enforcement.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 29') AND label = 'State standing to sue the federal government';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 3633 · CFTC jurisdiction over digital commodities → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Gives the CFTC power over spot markets in digital commodities, a broad new rule for that market.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 3633') AND label = 'CFTC jurisdiction over digital commodities';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 3633 · SEC jurisdiction over investment-contract assets → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Keeps SEC oversight of digital assets sold as investment contracts.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 3633') AND label = 'SEC jurisdiction over investment-contract assets';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 3633 · Registration and disclosure framework → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Sets registration, custody and disclosure rules for digital-asset firms.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 3633') AND label = 'Registration and disclosure framework';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 3838 · $892.6B national-defense topline → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Sets a $892.6 billion defense total.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 3838') AND label = '$892.6B national-defense topline';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 3838 · 3.8% military pay raise → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'A 3.8 percent pay raise for service members; the row does not give a CBO amount.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 3838') AND label = '3.8% military pay raise';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 3838 · Acquisition-process overhaul → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Changes how the Defense Department buys weapons and services.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 3838') AND label = 'Acquisition-process overhaul';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 4 · Foreign aid & State Department rescission → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Cancels about $7.9 billion in State Department and foreign-aid funds.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 4') AND label = 'Foreign aid & State Department rescission';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 4 · Public-broadcasting rescission (CPB) → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Cancels about $1.1 billion for the Corporation for Public Broadcasting.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 4') AND label = 'Public-broadcasting rescission (CPB)';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 4 · PEPFAR carve-out (restored) → neutral
  UPDATE vr_measure_provisions
     SET weight_level = 0,
         weight_reason = 'Describes PEPFAR cuts taken out before passage, so it takes no side in the final law.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 4') AND label = 'PEPFAR carve-out (restored)';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 4 · Rescission mechanism (Impoundment Control Act / DOGE) → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Uses the Impoundment Control Act process to approve the cuts.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 4') AND label = 'Rescission mechanism (Impoundment Control Act / DOGE)';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 471 · Fireshed management areas + Fireshed Center → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Creates fireshed management areas and a Fireshed Center.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 471') AND label = 'Fireshed management areas + Fireshed Center';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 471 · Expedited environmental review for forest projects → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Speeds environmental review for forest projects in set areas.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 471') AND label = 'Expedited environmental review for forest projects';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 471 · Shorter litigation timelines → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Tightens court-challenge windows for covered forest projects.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 471') AND label = 'Shorter litigation timelines';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 6703 · Cost-sharing reduction (CSR) funding → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Funds ACA cost-sharing-reduction payments, unfunded since 2017.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 6703') AND label = 'Cost-sharing reduction (CSR) funding';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 6703 · Association Health Plans expansion → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Broadens Association Health Plans for small businesses.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 6703') AND label = 'Association Health Plans expansion';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 6703 · CHOICE arrangements → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Writes CHOICE arrangements into law with a small-employer tax credit.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 6703') AND label = 'CHOICE arrangements';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 6703 · Pharmacy-benefit-manager transparency → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Requires PBMs to disclose prices and rebates to plan sponsors.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 6703') AND label = 'Pharmacy-benefit-manager transparency';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 7567 · Commodity & crop-insurance support → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Reauthorizes commodity programs and crop insurance.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 7567') AND label = 'Commodity & crop-insurance support';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 7567 · Nutrition / SNAP title → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Reauthorizes SNAP and nutrition programs, the largest share of farm-bill spending.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 7567') AND label = 'Nutrition / SNAP title';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 7567 · Conservation programs → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Continues farm conservation programs.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 7567') AND label = 'Conservation programs';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 7567 · Pesticide liability shield — Sec. 10205 (removed) → neutral (removed)
  UPDATE vr_measure_provisions
     SET weight_level = 0,
         weight_reason = 'Removed before passage; not in the final text, so not scored.',
         removed = true,
         description = replace(replace(description, 'a bipartisan amendment', 'an amendment'), 'the same bipartisan amendment', 'the same amendment')
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 7567') AND label = 'Pesticide liability shield — Sec. 10205 (removed)';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 7567 · State label/usage limits — Sec. 10206 (removed) → neutral (removed)
  UPDATE vr_measure_provisions
     SET weight_level = 0,
         weight_reason = 'Removed before passage; not in the final text, so not scored.',
         removed = true,
         description = replace(replace(description, 'a bipartisan amendment', 'an amendment'), 'the same bipartisan amendment', 'the same amendment')
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 7567') AND label = 'State label/usage limits — Sec. 10206 (removed)';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 7567 · Local preemption — Sec. 10207 (removed) → neutral (removed)
  UPDATE vr_measure_provisions
     SET weight_level = 0,
         weight_reason = 'Removed before passage; not in the final text, so not scored.',
         removed = true,
         description = replace(replace(description, 'a bipartisan amendment', 'an amendment'), 'the same bipartisan amendment', 'the same amendment')
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 7567') AND label = 'Local preemption — Sec. 10207 (removed)';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 S. 1071 · $900.6B national-defense topline → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Sets about $900.6 billion for defense.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 1071') AND label = '$900.6B national-defense topline';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 S. 1071 · 3.8% military pay raise → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'A 3.8 percent pay raise for service members; the row does not give a CBO amount.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 1071') AND label = '3.8% military pay raise';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 S. 1071 · Acquisition-process overhaul → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Changes how the Defense Department buys weapons and services.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 1071') AND label = 'Acquisition-process overhaul';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 S. 146 · Criminal ban on nonconsensual intimate images → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'New federal crime for publishing nonconsensual intimate images, including deepfakes.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 146') AND label = 'Criminal ban on nonconsensual intimate images';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 S. 146 · Platform 48-hour notice-and-removal duty → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'New 48-hour takedown duty for covered platforms.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 146') AND label = 'Platform 48-hour notice-and-removal duty';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 S. 146 · FTC enforcement → neutral
  UPDATE vr_measure_provisions
     SET weight_level = 0,
         weight_reason = 'No topic key on this row, so it is shown but not scored.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 146') AND label = 'FTC enforcement';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 S. 146 · Free-speech / over-removal concern → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'The takedown duty and its liability shield, read for the free-speech concern raised in debate.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 146') AND label = 'Free-speech / over-removal concern';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 S. 1582 · 1:1 reserve backing → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Requires 1:1 reserves for stablecoin issuers.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 1582') AND label = '1:1 reserve backing';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 S. 1582 · Issuer licensing regime → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Sets the first federal licensing rules for who may issue stablecoins.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 1582') AND label = 'Issuer licensing regime';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 S. 1582 · Consumer protections & disclosures → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Sets redemption, reporting and disclosure rules for issuers.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 1582') AND label = 'Consumer protections & disclosures';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 S. 1582 · Anti-money-laundering & sanctions compliance → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Applies anti-money-laundering and sanctions laws to issuers.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 1582') AND label = 'Anti-money-laundering & sanctions compliance';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 S. 1582 · Dual federal–state oversight → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Lets smaller issuers choose a State regime.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 1582') AND label = 'Dual federal–state oversight';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 S. 331 · Permanent class-wide Schedule I placement → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Makes the class-wide Schedule I listing of fentanyl-related drugs permanent; it has been in place since 2018.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 331') AND label = 'Permanent class-wide Schedule I placement';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 S. 331 · Mandatory-minimum triggers → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Applies fentanyl-analogue mandatory minimums to this drug class.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 331') AND label = 'Mandatory-minimum triggers';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 S. 331 · Alternative Schedule I research registration → minor
  UPDATE vr_measure_provisions
     SET weight_level = 1,
         weight_reason = 'A faster research registration path for approved researchers.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 331') AND label = 'Alternative Schedule I research registration';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 8800 · Israel defense cooperation → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Extends the Israel war reserve stockpile and joint anti-tunnel and counter-drone work.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 8800') AND label = 'Israel defense cooperation';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 8800 · Military pay, allowances and leave → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Changes military special pays, housing and cost-of-living allowances, leave and the death gratuity.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 8800') AND label = 'Military pay, allowances and leave';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 8800 · Military child care → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Adds child-care grants and help for military families.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 8800') AND label = 'Military child care';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 8800 · Merit-only military personnel actions → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Requires military promotions and command picks to use only merit and bars considering race or national origin.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 8800') AND label = 'Merit-only military personnel actions';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 8800 · Military Chaplains Modernization Act → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Writes the duties and protections of military chaplains into law.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 8800') AND label = 'Military Chaplains Modernization Act';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 8800 · Taiwan security cooperation → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Makes up to $1 billion available for Taiwan security cooperation, which is not more than $1 billion.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 8800') AND label = 'Taiwan security cooperation';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 8800 · Limits on Chinese military companies and goods → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Extends reporting on Chinese military companies and bars some Chinese-made goods.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 8800') AND label = 'Limits on Chinese military companies and goods';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 8800 · Military support at the southwest border → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Names military support at the southwest border as one planned operation.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 8800') AND label = 'Military support at the southwest border';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 8800 · Defense network security and the Cybersecurity Act → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Covers defense cybersecurity and reauthorizes the Cybersecurity Act of 2015.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 8800') AND label = 'Defense network security and the Cybersecurity Act';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 8800 · Military AI adoption → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Sets up ways to deploy military AI models and updates AI policy.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 8800') AND label = 'Military AI adoption';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 8800 · Nuclear forces and the NNSA → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Covers nuclear forces and funds the National Nuclear Security Administration.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 8800') AND label = 'Nuclear forces and the NNSA';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 8800 · SAVE America Act: proof of citizenship to register → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Requires proof of U.S. citizenship to register to vote in federal elections nationwide.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 8800') AND label = 'SAVE America Act: proof of citizenship to register';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 8800 · SAVE America Act: photo ID to vote → major
  UPDATE vr_measure_provisions
     SET weight_level = 4,
         weight_reason = 'Requires photo ID to vote in federal elections nationwide.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 8800') AND label = 'SAVE America Act: photo ID to vote';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 8800 · TRICARE gender care ban and DODEA sports rule → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Bars TRICARE coverage of gender-related care and sets a sports-by-sex rule at Defense Department schools.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 8800') AND label = 'TRICARE gender care ban and DODEA sports rule';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 8800 · DODEA school sports by sex → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Sets a sports-by-sex rule at Defense Department schools.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 8800') AND label = 'DODEA school sports by sex';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 8800 · Carrying firearms on military installations → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Lets service members and defense civilians carry firearms on installations if the commander permits.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 8800') AND label = 'Carrying firearms on military installations';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 H.R. 8800 · Collective bargaining for defense civilians → minor
  UPDATE vr_measure_provisions
     SET weight_level = 1,
         weight_reason = 'One fiscal year only: bars fiscal year 2027 defense funds from carrying out the order that ended union bargaining for many defense civilians.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.R. 8800') AND label = 'Collective bargaining for defense civilians';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 S. 2296 · Ukraine Security Assistance Initiative → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Extends and changes the Ukraine Security Assistance Initiative.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 2296') AND label = 'Ukraine Security Assistance Initiative';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 S. 2296 · Ukraine and Russia matters → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Extends the ban on recognizing Russian control of Ukrainian land and plans depot work for Ukraine.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 2296') AND label = 'Ukraine and Russia matters';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 S. 2296 · Taiwan security cooperation → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Widens the Taiwan Security Cooperation Initiative and adds joint drone work.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 2296') AND label = 'Taiwan security cooperation';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 S. 2296 · FIGHT China Act → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Lets the President sanction Chinese military-linked companies and screens some U.S. investment in Chinese national security technology.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 2296') AND label = 'FIGHT China Act';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 S. 2296 · Nuclear forces and the NNSA → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Sets timelines for nuclear missiles and funds the National Nuclear Security Administration.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 2296') AND label = 'Nuclear forces and the NNSA';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 S. 2296 · Cyber Command and military AI → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Sets a cyber workforce strategy and AI rules for military cyber.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 2296') AND label = 'Cyber Command and military AI';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 S. 2296 · Defense cybersecurity and IT → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Covers defense cybersecurity and information technology.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 2296') AND label = 'Defense cybersecurity and IT';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 S. 2296 · Military child care → minor
  UPDATE vr_measure_provisions
     SET weight_level = 1,
         weight_reason = 'More child-care options for military families, plus a pilot to keep child-care workers and a report on unmet need.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 2296') AND label = 'Military child care';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 S. 2296 · Subsistence allowance floor and pay clarity → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Ties the enlisted food allowance to food costs so it cannot go down from the year before.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 2296') AND label = 'Subsistence allowance floor and pay clarity';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  -- 119 S. 2296 · Repeal of DoD diversity provisions → standard
  UPDATE vr_measure_provisions
     SET weight_level = 2,
         weight_reason = 'Removes Defense Department diversity provisions from law.'
   WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 2296') AND label = 'Repeal of DoD diversity provisions';
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;

  RAISE NOTICE 'provision weights: % row(s) leveled', n;
END $$;
