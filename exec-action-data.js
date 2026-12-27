/* ═══════════════════════════════════════════════════════════════════════════
   PolitiDex — ✒️ EXECUTIVE ENACTMENT RECORD · action data (window.EXEC_ACTIONS)
   ═══════════════════════════════════════════════════════════════════════════
   GENERATED FILE — do not edit by hand.
     source:    db/exec-action-seed.json
     generator: scripts/gen-exec-action-data.mjs
     gate:      scripts/test-exec-data.mjs (fails if this file drifts from the seed)

   Edit the seed and re-run the generator. A hand edit here would be silently
   reverted by the next generation, and worse, would let the browser publish a
   standing or a citation the curated seed does not carry.

   WHAT THIS IS
   The formal actions on file for each executive figure — signed legislation,
   vetoes, executive orders and formal directives — in exactly the shape
   exec-record.js's actionsFor() / standingOf() already read: per-issue mappings
   with a direction, and an append-only standing log where every entry carries its
   own citation. Curation commentary ("_"-prefixed keys in the seed) is stripped;
   the rationales and standing notes the UI renders are kept in full.

   WHY IT IS ITS OWN FILE
   It is loaded only where an executive profile can be rendered, so the read path
   (exec-record.js) and the vocabulary stay useful in contexts that never need the
   payload. exec-record.js reads window.EXEC_ACTIONS lazily and returns an honest
   empty record when it is absent, so a page that omits this file shows nothing
   rather than guessing — which is also what happens offline before it loads.

   NO SCORE LIVES HERE. There is no ratio, no total and no field that could become
   one; see exec-record.js's header for why a percentage over these rows would
   divide by a number we invented.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  // Idempotent, and never clobbers a payload another surface already installed.
  if (window.EXEC_ACTIONS) return;
  window.EXEC_ACTIONS = {
    "trump": [
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13765",
        "executiveOrderNumber": 13765,
        "title": "Minimizing the Economic Burden of the Patient Protection and Affordable Care Act Pending Repeal",
        "actedAt": "2017-01-20",
        "publishedAt": "2017-01-24",
        "term": "45",
        "frCitation": "82 FR 8351",
        "frDocumentNumber": "2017-01799",
        "sourceUrl": "https://www.federalregister.gov/documents/2017/01/24/2017-01799/minimizing-the-economic-burden-of-the-patient-protection-and-affordable-care-act-pending-repeal",
        "sourceLabel": "Federal Register — Executive Order 13765, 82 FR 8351",
        "issues": [
          {
            "issueKey": "healthcare",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 90,
            "plain": "Told every agency with authority under the Affordable Care Act to waive, delay or grant exemptions from any of its requirements that impose a cost or a penalty, while repeal was pursued. That loosens the coverage law's reach without Congress changing it.",
            "counts": "This issue is about the reach of the coverage law. The order works on that reach without repealing anything: every agency holding authority under the Affordable Care Act is told to waive, defer or exempt wherever a requirement imposes a cost or a penalty.",
            "rationale": "Section 1 states the policy of seeking the prompt repeal of the Patient Protection and Affordable Care Act, and section 2 directs the Secretary of Health and Human Services and every other agency with authority under the Act to 'waive, defer, grant exemptions from, or delay the implementation of' any provision imposing a cost, fee, tax, penalty or regulatory burden. Narrowing the reach of the coverage law is what this direction means on this issue."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2017-01-24",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13765 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/01/24/2017-01799/minimizing-the-economic-burden-of-the-patient-protection-and-affordable-care-act-pending-repeal",
            "note": "Signed January 20, 2017 and published January 24, 2017 at 82 FR 8351. Unrevoked as of that date on the register's own disposition record. This is a statement about the register's record of presidential action and is not a statement about any challenge to the order."
          },
          {
            "status": "rescinded",
            "effectiveAt": "2021-01-28",
            "authority": "Executive Order 14009 of January 28, 2021, signed by the succeeding President",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13765 document record, disposition notes",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/01/24/2017-01799/minimizing-the-economic-burden-of-the-patient-protection-and-affordable-care-act-pending-repeal",
            "note": "The disposition note on the register's own record for this document reads, in full: 'Revoked by: EO 14009, January 28, 2021'. The order no longer stands. Revocation by a later President is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13767",
        "executiveOrderNumber": 13767,
        "title": "Border Security and Immigration Enforcement Improvements",
        "actedAt": "2017-01-25",
        "publishedAt": "2017-01-30",
        "term": "45",
        "frCitation": "82 FR 8793",
        "frDocumentNumber": "2017-02095",
        "sourceUrl": "https://www.federalregister.gov/documents/2017/01/30/2017-02095/border-security-and-immigration-enforcement-improvements",
        "sourceLabel": "Federal Register — Executive Order 13767, 82 FR 8793",
        "issues": [
          {
            "issueKey": "border_security",
            "direction": "advances",
            "isPrimary": true,
            "weight": 95,
            "plain": "Ordered the immediate construction of a continuous, impassable physical wall along the southern border, staffed and monitored. Building that barrier is the commitment this issue tracks.",
            "rationale": "Section 2(a) sets as the policy of the executive branch to secure the southern border 'through the immediate construction of a physical wall on the southern border, monitored and supported by adequate personnel', and section 3(e) defines that wall as a contiguous, impassable physical barrier."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2017-01-30",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13767 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/01/30/2017-02095/border-security-and-immigration-enforcement-improvements",
            "note": "Signed January 25, 2017 and published January 30, 2017 at 82 FR 8793. Unrevoked as of that date on the register's own disposition record. This is a statement about the register's record of presidential action and is not a statement about any challenge to the order."
          },
          {
            "status": "rescinded",
            "effectiveAt": "2021-02-02",
            "authority": "Executive Order 14010 of February 2, 2021, signed by the succeeding President",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13767 document record, disposition notes",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/01/30/2017-02095/border-security-and-immigration-enforcement-improvements",
            "note": "The disposition note on the register's own record for this document reads, in full: 'Revoked by: EO 14010, February 2, 2021'. The order no longer stands. Revocation by a later President is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13783",
        "executiveOrderNumber": 13783,
        "title": "Promoting Energy Independence and Economic Growth",
        "actedAt": "2017-03-28",
        "publishedAt": "2017-03-31",
        "term": "45",
        "frCitation": "82 FR 16093",
        "frDocumentNumber": "2017-06576",
        "sourceUrl": "https://www.federalregister.gov/documents/2017/03/31/2017-06576/promoting-energy-independence-and-economic-growth",
        "sourceLabel": "Federal Register — Executive Order 13783, 82 FR 16093",
        "issues": [
          {
            "issueKey": "energy_production",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Ordered agencies to go back through existing rules and suspend, revise or rescind any that burden domestic energy development. Clearing regulatory obstacles is the mechanism it uses to raise output.",
            "rationale": "Section 1(c) makes it the policy of the United States that agencies immediately review existing regulations that potentially burden the development or use of domestically produced energy resources and 'appropriately suspend, revise, or rescind those that unduly burden' that development."
          },
          {
            "issueKey": "climate_action",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 85,
            "plain": "Directed the EPA to review the Clean Power Plan — the rule limiting power-plant carbon emissions — and suspend, revise or rescind it. Pulling back the main federal carbon rule cuts against this issue.",
            "counts": "Filed here as the second reading of an energy order. The rule it sends back for review, the Clean Power Plan, was the federal government's principal limit on power-plant carbon, which is the subject this issue tracks.",
            "rationale": "Section 4 directs the Administrator of the Environmental Protection Agency to take all steps necessary to review the Clean Power Plan and its related rules and guidance for consistency with section 1, and as soon as practicable to suspend, revise or rescind them if appropriate."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2017-03-31",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13783 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/03/31/2017-06576/promoting-energy-independence-and-economic-growth",
            "note": "Signed March 28, 2017 and published March 31, 2017 at 82 FR 16093. Unrevoked as of that date on the register's own disposition record. This is a statement about the register's record of presidential action and is not a statement about any challenge to the order."
          },
          {
            "status": "rescinded",
            "effectiveAt": "2021-01-20",
            "authority": "Executive Order 13990 of January 20, 2021, signed by the succeeding President",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13783 document record, disposition notes",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/03/31/2017-06576/promoting-energy-independence-and-economic-growth",
            "note": "The disposition note on the register's own record for this document ends: 'Revoked by: EO 13990, January 20, 2021'. The same note records that this order itself revoked Executive Order 13653 of November 1, 2013, which is the shape of the whole exchange and is why it is quoted rather than summarized. The order no longer stands. Revocation by a later President is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13789",
        "executiveOrderNumber": 13789,
        "title": "Identifying and Reducing Tax Regulatory Burdens",
        "actedAt": "2017-04-21",
        "term": "45",
        "sourceUrl": "https://www.federalregister.gov/documents/2017/04/26/2017-08586/identifying-and-reducing-tax-regulatory-burdens",
        "sourceLabel": "Federal Register — Executive Order 13789, 82 FR 19317",
        "frCitation": "82 FR 19317",
        "frDocumentNumber": "2017-08586",
        "publishedAt": "2017-04-26",
        "issues": [
          {
            "issueKey": "lower_taxes",
            "direction": "advances",
            "isPrimary": true,
            "weight": 55,
            "plain": "Ordered Treasury to find the tax regulations issued since 2016 that impose an undue financial burden and to delay, modify or rescind them — a narrow touch on this issue, because it moves regulations rather than rates.",
            "rationale": "Section 2(a) directs the Secretary of the Treasury to review all significant tax regulations issued on or after January 1, 2016 and identify those that \"impose an undue financial burden on United States taxpayers,\" \"add undue complexity to the Federal tax laws,\" or \"exceed the statutory authority of the Internal Revenue Service.\" Section 2(b) directs the Secretary to recommend specific mitigating actions and to \"take appropriate steps to cause the effective date of such regulations to be delayed or suspended, to the extent permitted by law, and to modify or rescind such regulations as appropriate.\" Mapped at reduced weight because the chip is written about tax RATES and this order reaches only the regulations built on top of them; the `plain` line says so rather than borrowing the force of a rate cut."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2017-04-26",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13789 document record, 82 FR 19317",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/04/26/2017-08586/identifying-and-reducing-tax-regulatory-burdens",
            "note": "Signed April 21, 2017 and published April 26, 2017 at 82 FR 19317. The register’s disposition record for this document carries a single cross-reference, back to Executive Order 12866 of September 30, 1993, and no entry revoking or superseding it, so it stands as published. This is a statement about the register’s record of presidential action and is not a statement about any challenge to the order."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13799",
        "executiveOrderNumber": 13799,
        "title": "Establishment of Presidential Advisory Commission on Election Integrity",
        "actedAt": "2017-05-11",
        "term": "45",
        "sourceUrl": "https://www.federalregister.gov/documents/2017/05/16/2017-10003/establishment-of-presidential-advisory-commission-on-election-integrity",
        "sourceLabel": "Federal Register — Executive Order 13799, 82 FR 22389",
        "frCitation": "82 FR 22389",
        "frDocumentNumber": "2017-10003",
        "publishedAt": "2017-05-16",
        "issues": [
          {
            "issueKey": "voter_id",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Stood up a presidential commission to study how people register and cast ballots in federal elections, and to report on the weaknesses that could put ineligible people on the rolls.",
            "counts": "This issue is about proving eligibility at registration and at the ballot. The commission's remit was narrower — the records and practices that let ineligible registrations stand — so the link here is secondary to the election-integrity one.",
            "rationale": "Section 1 establishes the Presidential Advisory Commission on Election Integrity. Section 3 gives it the mission of studying the registration and balloting processes used in Federal elections, reporting on practices that enhance or undermine confidence in them, and reporting on the vulnerabilities in those systems and practices that could lead to improper registrations and improper ballots, including fraudulent ones. Section 4 defines both of those terms by reference to legal eligibility. It is an advisory body: it studies and reports, and section 3 gives it no power to change any State’s eligibility rules. Mapped at reduced weight and filed as a secondary reading for that reason — the chip is about requiring photo identification, and a commission charged with examining eligibility safeguards moves toward that position without imposing one."
          },
          {
            "issueKey": "election_integrity",
            "direction": "advances",
            "isPrimary": true,
            "weight": 75,
            "plain": "Made federal election security a standing White House project by creating a commission chaired by the Vice President to report on what undermines public confidence in federal elections.",
            "rationale": "Sections 1–3, above. Carried as the primary mapping because the commission the order creates is an election-integrity body by its own name and charge; the identification question below is one item inside that charge rather than the charge itself."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2017-05-16",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13799 document record, 82 FR 22389",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/05/16/2017-10003/establishment-of-presidential-advisory-commission-on-election-integrity",
            "note": "Signed May 11, 2017 and published May 16, 2017 at 82 FR 22389. The commission it created operated under this order for just under eight months. That period is a fact about the record and is reported separately from what ended it, which is the row below. This is a statement about the register’s record of presidential action and is not a statement about any challenge to the order."
          },
          {
            "status": "rescinded",
            "effectiveAt": "2018-01-03",
            "authority": "Executive Order 13820 of January 3, 2018, signed by the same President",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13820, Termination of Presidential Advisory Commission on Election Integrity, 83 FR 969",
            "sourceUrl": "https://www.federalregister.gov/documents/2018/01/08/2018-00240/termination-of-presidential-advisory-commission-on-election-integrity",
            "note": "This document's own register record carries no “Revoked by:” entry — the reciprocal note sits on the revoking order, whose disposition record reads, in full: “Revokes: EO 13799, May 11, 2017”. The operative text is section 1 of Executive Order 13820: “Executive Order 13799 of May 11, 2017 (Establishment of Presidential Advisory Commission on Election Integrity), is hereby revoked, and the Presidential Advisory Commission on Election Integrity is accordingly terminated.” Both were read from Executive Order 13820’s own record. Revocation is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it. The terminating order states no position of its own, which is why it is recorded here as standing and is not filed as an instrument with a direction of its own."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13813",
        "executiveOrderNumber": 13813,
        "title": "Promoting Healthcare Choice and Competition Across the United States",
        "actedAt": "2017-10-12",
        "term": "45",
        "sourceUrl": "https://www.federalregister.gov/documents/2017/10/17/2017-22677/promoting-healthcare-choice-and-competition-across-the-united-states",
        "sourceLabel": "Federal Register — Executive Order 13813, 82 FR 48385",
        "frCitation": "82 FR 48385",
        "frDocumentNumber": "2017-22677",
        "publishedAt": "2017-10-17",
        "issues": [
          {
            "issueKey": "healthcare_costs",
            "direction": "advances",
            "isPrimary": true,
            "weight": 70,
            "plain": "Ordered Labor, Treasury and HHS to widen three cheaper alternatives to Affordable Care Act plans — association health plans, short-term policies and health reimbursement arrangements — on the stated ground that exchange premiums had roughly doubled since 2013.",
            "rationale": "Section 1(a) states the policy of facilitating \"a healthcare system that provides high-quality care at affordable prices\" and finds that the average exchange premium in the 39 healthcare.gov States \"is more than double the average overall individual market premium recorded in 2013.\" Section 1(b) names association health plans, short-term limited-duration insurance and health reimbursement arrangements as the three near-term priorities. Sections 2, 3 and 4 direct the Secretaries of Labor, the Treasury and Health and Human Services to consider rulemaking expanding each. Mapped to the price chip rather than to the coverage chip because the order’s own stated mechanism is cost."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2017-10-17",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13813 document record, 82 FR 48385",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/10/17/2017-22677/promoting-healthcare-choice-and-competition-across-the-united-states",
            "note": "Signed October 12, 2017 and published October 17, 2017 at 82 FR 48385. Unrevoked as of that date on the register’s own disposition record. This is a statement about the register’s record of presidential action and is not a statement about any challenge to the order."
          },
          {
            "status": "rescinded",
            "effectiveAt": "2021-01-28",
            "authority": "Executive Order 14009 of January 28, 2021, signed by the succeeding President",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13813 document record, disposition notes",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/10/17/2017-22677/promoting-healthcare-choice-and-competition-across-the-united-states",
            "note": "The disposition note on the register’s own record for this document reads, in full: \"Revoked by: EO 14009, January 28, 2021.\" The order no longer stands. Revocation by a later President is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it."
          }
        ]
      },
      {
        "actionClass": "signed_law",
        "documentId": "Public Law 115-97",
        "measureNumber": "H.R. 1",
        "congress": 115,
        "chamber": "house",
        "title": "To provide for reconciliation pursuant to titles II and V of the concurrent resolution on the budget for fiscal year 2018",
        "actedAt": "2017-12-22",
        "term": "45",
        "sourceUrl": "https://www.congress.gov/bill/115th-congress/house-bill/1",
        "sourceLabel": "Congress.gov — H.R. 1, 115th Congress",
        "issues": [
          {
            "issueKey": "lower_taxes",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "circularWithStance": true,
            "circularNote": "Declared, not matched. The only lower_taxes stance card on file reads \"Signed the 2017 Tax Cuts and Jobs Act and backs extending the individual and pass-through cuts,\" with an evidence line of \"Signed Tax Cuts and Jobs Act (2017).\" That card is a narration of THIS law, so this law cannot test it — but the mechanical guard in consistency.js#execCircular would not have caught it, because the card names the act by a popular short title that the enrolled text does not carry and that therefore appears in none of this row’s identifiers. The flag is set by hand for that reason. The row still ships: it is real, sourced record and the lane renders it. It simply cannot be scored, and it is not counted in this issue’s scored depth.",
            "plain": "Signed the 2017 law cutting individual income-tax rates through 2025 and cutting the corporate rate to 21 percent.",
            "rationale": "Section 11001 adds Internal Revenue Code section 1(j), setting reduced individual rate tables for taxable years beginning after December 31, 2017 and before January 1, 2026; title I also reduces the corporate rate to 21 percent. Verified against GPO’s published enrolled text, PLAW-115publ97, approved December 22, 2017."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2017-12-22",
            "authority": "Passed by Congress and signed by the President",
            "basis": "enacted_law_published",
            "sourceLabel": "GovInfo — Public Law 115-97, enrolled text as published by GPO",
            "sourceUrl": "https://www.govinfo.gov/content/pkg/PLAW-115publ97/html/PLAW-115publ97.htm",
            "note": "Enacted and published as Public Law 115-97, approved December 22, 2017. Nothing on file repeals it. Read the limit precisely: several of its individual-side provisions were written to expire after 2025 and were later made permanent by Public Law 119-21, which is a separate row in this record. This states that the law exists and stands as published; it is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13839",
        "executiveOrderNumber": 13839,
        "title": "Promoting Accountability and Streamlining Removal Procedures Consistent With Merit System Principles",
        "actedAt": "2018-05-25",
        "publishedAt": "2018-06-01",
        "term": "45",
        "frCitation": "83 FR 25343",
        "frDocumentNumber": "2018-11939",
        "sourceUrl": "https://www.federalregister.gov/documents/2018/06/01/2018-11939/promoting-accountability-and-streamlining-removal-procedures-consistent-with-merit-system-principles",
        "sourceLabel": "Federal Register — Executive Order 13839, 83 FR 25343",
        "issues": [
          {
            "issueKey": "civil_service_control",
            "direction": "advances",
            "isPrimary": true,
            "weight": 75,
            "plain": "Barred agencies from agreeing to progressive-discipline steps or grievance rights before removing a career employee, and held the period to fix performance to 30 days. It moves control over firings from negotiated procedure to the agency head.",
            "rationale": "Section 2 sets the principles: agencies should limit the opportunity period to demonstrate acceptable performance under 5 U.S.C. 4302(c)(6) to the time that provides sufficient opportunity, supervisors and deciding officials should not be required to use progressive discipline, and agencies should not require suspension of an employee before proposing to remove that employee. Section 4 then makes those principles binding: no agency shall make an agreement, including a collective bargaining agreement, that limits its discretion to employ chapter 75 procedures to address unacceptable performance, that requires chapter 43 procedures before removing an employee for unacceptable performance, or that limits its discretion to remove an employee from Federal service without first engaging in progressive discipline, and section 4(c) holds the demonstration period to 30 days except where the agency determines in its sole and exclusive discretion that longer is necessary. Section 3 directs agency heads to endeavor to exclude from grievance procedures negotiated under 5 U.S.C. 7121 any dispute concerning decisions to remove an employee from Federal service. The instrument narrows the adverse-action protections attached to career executive-branch employees, which is what this key records."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2018-06-01",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13839 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2018/06/01/2018-11939/promoting-accountability-and-streamlining-removal-procedures-consistent-with-merit-system-principles",
            "note": "Signed May 25, 2018 and published June 1, 2018 at 83 FR 25343. Unrevoked as of that date on the register's own disposition record. This is a statement about the register's record of presidential action and is not a statement about any challenge to the order."
          },
          {
            "status": "rescinded",
            "effectiveAt": "2021-01-22",
            "authority": "Executive Order 14003 of January 22, 2021, signed by the succeeding President",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13839 document record, disposition notes",
            "sourceUrl": "https://www.federalregister.gov/documents/2018/06/01/2018-11939/promoting-accountability-and-streamlining-removal-procedures-consistent-with-merit-system-principles",
            "note": "The disposition note on the register's own record for this document reads, in full: 'Revoked by: EO 14003 of January 22, 2021'. The order no longer stands, and the register records no later reinstatement of it — which is the whole difference between this document and Executive Order 13957, whose record carries one, and the reason the two first-term orders in this wave are filed with opposite current standings. Revocation by a later President is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it."
          }
        ]
      },
      {
        "actionClass": "vetoed_law",
        "documentId": "H.J. Res. 46 (116th Congress)",
        "measureNumber": "H.J. Res. 46",
        "congress": 116,
        "chamber": "house",
        "title": "Relating to a national emergency declared by the President on February 15, 2019",
        "actedAt": "2019-03-15",
        "term": "45",
        "sourceUrl": "https://www.congress.gov/bill/116th-congress/house-joint-resolution/46",
        "sourceLabel": "Congress.gov — H.J. Res. 46, 116th Congress",
        "issues": [
          {
            "issueKey": "border_security",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 90,
            "plain": "Vetoed the resolution that would have terminated the February 2019 border national emergency, keeping the emergency — and the authorities it opened for barrier construction — in place.",
            "counts": "Terminating the February 2019 national emergency would have closed off the authorities being used to build barrier along the southern border. That is what files the resolution on border security rather than on emergency powers alone.",
            "rationale": "The direction recorded here describes the RESOLUTION, not the action taken against it: H.J. Res. 46 would have terminated the national emergency related to the U.S.-Mexico border declared on February 15, 2019, which cuts against this issue. The record engine inverts a blocking action, so the veto itself reads the other way — it kept that emergency in place."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2019-03-26",
            "authority": "The House of Representatives, on the question of passage notwithstanding the objections of the President",
            "basis": "congressional_action_record",
            "sourceLabel": "Congress.gov — H.J. Res. 46, 116th Congress, legislative action history",
            "sourceUrl": "https://www.congress.gov/bill/116th-congress/house-joint-resolution/46/all-actions",
            "note": "The resolution was returned to the House with the President's objections on March 15, 2019. On March 26, 2019 the House took up passage notwithstanding those objections and did not reach the two-thirds Article I, section 7 requires; the tally was 248 to 181. The resolution therefore never became law and the emergency it would have terminated stayed in place. This states what Congress did with the returned resolution and says nothing about any challenge to the veto or to anything the veto preserved."
          }
        ]
      },
      {
        "actionClass": "vetoed_law",
        "documentId": "S.J. Res. 7 (116th Congress)",
        "measureNumber": "S.J. Res. 7",
        "congress": 116,
        "chamber": "senate",
        "title": "A joint resolution to direct the removal of United States Armed Forces from hostilities in the Republic of Yemen that have not been authorized by Congress",
        "actedAt": "2019-04-16",
        "term": "45",
        "sourceUrl": "https://www.congress.gov/bill/116th-congress/senate-joint-resolution/7",
        "sourceLabel": "Congress.gov — S.J. Res. 7, 116th Congress",
        "issues": [
          {
            "issueKey": "restraint",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Vetoed the resolution directing the withdrawal of U.S. forces from the Yemen conflict, which Congress had never authorized. Blocking it kept those forces committed.",
            "counts": "A war powers resolution is the instrument Congress uses to pull forces out of a conflict it never authorized. This one covered Yemen, which is why the action taken on it is filed against a promise to end wars rather than start them.",
            "rationale": "The direction recorded here describes the RESOLUTION, not the action taken against it. S.J. Res. 7 would have directed the removal of United States Armed Forces from hostilities in the Republic of Yemen that Congress had not authorized, which advances this issue. The record engine inverts a blocking action, so the veto reads the other way."
          },
          {
            "issueKey": "war_powers",
            "direction": "advances",
            "isPrimary": false,
            "weight": 75,
            "plain": "The blocked resolution would have required congressional authorization for the forces committed to that conflict; the veto left them there without it.",
            "counts": "War powers is the constitutional question underneath the Yemen resolution: whether forces already committed need authorization from Congress to stay committed. The resolution put that question directly, which is why it is filed here as well as under restraint.",
            "rationale": "Re-keyed from america_first_fp in the August 2026 taxonomy split: this row was always about who authorizes the use of force, not about what the United States funds abroad, and the narrowed america_first_fp key covers aid and commitments only. Same inversion as the restraint row above — the direction is the resolution’s. A resolution directing removal of forces from hostilities Congress had not authorized advances the claim that Congress must authorize them, so the veto is read against it."
          },
          {
            "issueKey": "yemen_policy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 85,
            "plain": "Vetoed the resolution directing withdrawal of U.S. forces from hostilities in Yemen that Congress had not authorized.",
            "counts": "The resolution names Yemen as its subject, so the action taken on it is an act about Yemen as well as about restraint and war powers.",
            "rationale": "Yemen is the resolution’s own subject: S.J. Res. 7 directed removal of United States Armed Forces from hostilities in the Republic of Yemen. Filed alongside the restraint and war-powers rows, not in place of them. The key names a country, so no side is read on it; the direction field records the resolution, as on the rows above."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2019-05-02",
            "authority": "The Senate, on the question of passage notwithstanding the objections of the President",
            "basis": "congressional_action_record",
            "sourceLabel": "Congress.gov — S.J. Res. 7, 116th Congress, legislative action history",
            "sourceUrl": "https://www.congress.gov/bill/116th-congress/senate-joint-resolution/7/all-actions",
            "note": "The resolution was returned to the Senate with the President's objections on April 16, 2019. On May 2, 2019 the Senate failed of passage over the veto, 53 to 45, short of the two-thirds Article I, section 7 requires. The resolution never became law. This states what Congress did with the returned resolution and says nothing about any challenge to the veto."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13877",
        "executiveOrderNumber": 13877,
        "title": "Improving Price and Quality Transparency in American Healthcare To Put Patients First",
        "actedAt": "2019-06-24",
        "term": "45",
        "sourceUrl": "https://www.federalregister.gov/documents/2019/06/27/2019-13945/improving-price-and-quality-transparency-in-american-healthcare-to-put-patients-first",
        "sourceLabel": "Federal Register — Executive Order 13877, 84 FR 30849",
        "frCitation": "84 FR 30849",
        "frDocumentNumber": "2019-13945",
        "publishedAt": "2019-06-27",
        "issues": [
          {
            "issueKey": "healthcare_costs",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "circularWithStance": true,
            "circularNote": "Declared, not matched. The healthcare_costs stance card on file is built entirely from remarks he gave on health-care price transparency on June 24, 2019 — the day he signed this order, at the event where he signed it. The card quotes the words and cites the Public Papers, and it names no document, so neither the identifier matcher nor an evidence-line check would fire; but the word and the deed here are the same event, and a document cannot test a card that is a transcript of its own signing ceremony. Flagged by hand for that reason. The row ships as record and is not counted in this issue’s scored depth.",
            "plain": "Ordered hospitals to publish the prices they actually negotiate rather than list rates, and told agencies to write rules giving patients an out-of-pocket estimate before they receive care.",
            "rationale": "Section 3 directs the Secretary of Health and Human Services to propose a rule requiring hospitals to publish \"standard charge information, including charges and information based on negotiated rates and for common or shoppable items and services, in an easy-to-understand, consumer-friendly, and machine-readable format.\" Section 4 directs the Secretaries of Health and Human Services, the Treasury and Labor to propose a rule requiring providers and insurers to give patients expected out-of-pocket cost information before care."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2019-06-27",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13877 document record, 84 FR 30849",
            "sourceUrl": "https://www.federalregister.gov/documents/2019/06/27/2019-13945/improving-price-and-quality-transparency-in-american-healthcare-to-put-patients-first",
            "note": "Signed June 24, 2019 and published June 27, 2019 at 84 FR 30849. The register’s disposition record for this document carries a single cross-reference, back to Executive Order 13813 of October 12, 2017, and no entry revoking or superseding it, so it stands as published. This is a statement about the register’s record of presidential action and is not a statement about any challenge to the order."
          }
        ]
      },
      {
        "actionClass": "signed_law",
        "documentId": "Public Law 116-136",
        "measureNumber": "H.R. 748",
        "congress": 116,
        "chamber": "house",
        "title": "Coronavirus Aid, Relief, and Economic Security Act",
        "actedAt": "2020-03-27",
        "term": "45",
        "sourceUrl": "https://www.congress.gov/bill/116th-congress/house-bill/748",
        "sourceLabel": "Congress.gov — H.R. 748, 116th Congress",
        "issues": [
          {
            "issueKey": "cut_spending",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 95,
            "plain": "Signed the CARES Act, whose section 601 appropriates $150 billion in new federal money for state, tribal and local governments alone. Enacting an appropriation of that size runs against a record of cutting spending.",
            "counts": "The question on this issue is whether federal spending goes down. This law sends $150 billion of new federal money to states, tribes and localities in a single appropriation, which puts it on the other side of that ledger.",
            "rationale": "Section 5001 adds a new title VI to the Social Security Act whose section 601(a)(1) provides that 'Out of any money in the Treasury of the United States not otherwise appropriated, there are appropriated for making payments to States, Tribal governments, and units of local government under this section, $150,000,000,000 for fiscal year 2020.' A direct appropriation of new federal money, quoted from the enrolled text rather than characterized from a topline."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2020-03-27",
            "authority": "Passed by Congress and signed by the President",
            "basis": "enacted_law_published",
            "sourceLabel": "GovInfo — Public Law 116-136, enrolled text as published by GPO",
            "sourceUrl": "https://www.govinfo.gov/content/pkg/PLAW-116publ136/html/PLAW-116publ136.htm",
            "note": "Enacted and published as Public Law 116-136, approved March 27, 2020, at 134 Stat. 281. Nothing on file repeals it. Individual time-limited authorities inside the Act ran on their own terms; this row is about the Act, not about any one of them, and the appropriation the mapping quotes was made on enactment. This states that the law exists and stands as published; it is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "vetoed_law",
        "documentId": "S.J. Res. 68 (116th Congress)",
        "measureNumber": "S.J. Res. 68",
        "congress": 116,
        "chamber": "senate",
        "title": "A joint resolution to direct the removal of United States Armed Forces from hostilities against the Islamic Republic of Iran that have not been authorized by Congress",
        "actedAt": "2020-05-06",
        "term": "45",
        "sourceUrl": "https://www.congress.gov/bill/116th-congress/senate-joint-resolution/68",
        "sourceLabel": "Congress.gov — S.J. Res. 68, 116th Congress",
        "issues": [
          {
            "issueKey": "restraint",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Vetoed the resolution directing withdrawal of U.S. forces from hostilities with Iran that Congress had not authorized, leaving that engagement in place.",
            "counts": "A war powers resolution is the instrument Congress uses to pull forces out of a conflict it never authorized. This one covered the hostilities with Iran, which is why the action taken on it is filed against a promise to end wars rather than start them.",
            "rationale": "The direction recorded here describes the RESOLUTION, not the action taken against it. S.J. Res. 68 would have directed the removal of United States Armed Forces from hostilities against the Islamic Republic of Iran that Congress had not authorized, which advances this issue. The record engine inverts a blocking action, so the veto reads the other way."
          },
          {
            "issueKey": "war_powers",
            "direction": "advances",
            "isPrimary": false,
            "weight": 75,
            "plain": "A second resolution asserting that this engagement lacked congressional authorization was blocked thirteen months after the first, leaving that question unanswered.",
            "counts": "The same constitutional question, asked about the hostilities with Iran. It is filed here because the resolution's assertion that the engagement lacked congressional authorization, rather than the deployment itself, is what the instrument was for.",
            "rationale": "Re-keyed from america_first_fp in the August 2026 taxonomy split, on the same reasoning as S.J. Res. 7: the claim under test is who authorizes hostilities, which the narrowed america_first_fp key no longer covers. The direction is the resolution’s and the veto is read against it. Filed separately from S.J. Res. 7 because it concerns a different country and has its own returned-resolution history."
          },
          {
            "issueKey": "iran_policy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 85,
            "plain": "Vetoed the resolution directing withdrawal of U.S. forces from hostilities against Iran that Congress had not authorized.",
            "counts": "The resolution names Iran as its subject, so the action taken on it is an act about Iran as well as about restraint and war powers.",
            "rationale": "Iran is the resolution’s own subject: S.J. Res. 68 directed removal of United States Armed Forces from hostilities against the Islamic Republic of Iran. Filed alongside the restraint and war-powers rows, not in place of them. The key names a country, so no side is read on it; the direction field records the resolution, as on the rows above."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2020-05-07",
            "authority": "The Senate, on the question of passage notwithstanding the objections of the President",
            "basis": "congressional_action_record",
            "sourceLabel": "Congress.gov — S.J. Res. 68, 116th Congress, legislative action history",
            "sourceUrl": "https://www.congress.gov/bill/116th-congress/senate-joint-resolution/68/all-actions",
            "note": "The resolution was returned to the Senate with the President's objections on May 6, 2020. On May 7, 2020 the Senate failed of passage over the veto, 49 to 44, short of the two-thirds Article I, section 7 requires. The resolution never became law. This states what Congress did with the returned resolution and says nothing about any challenge to the veto."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Presidential Memorandum, 85 FR 49587",
        "title": "Deferring Payroll Tax Obligations in Light of the Ongoing COVID-19 Disaster",
        "actedAt": "2020-08-08",
        "term": "45",
        "sourceUrl": "https://www.federalregister.gov/documents/2020/08/13/2020-17899/deferring-payroll-tax-obligations-in-light-of-the-ongoing-covid-19-disaster",
        "sourceLabel": "Federal Register — Presidential Memorandum of August 8, 2020, 85 FR 49587",
        "frCitation": "85 FR 49587",
        "frDocumentNumber": "2020-17899",
        "publishedAt": "2020-08-13",
        "status": [
          {
            "status": "expired",
            "effectiveAt": "2020-12-31",
            "authority": "By the terms of the memorandum itself, section 2",
            "basis": "register_continuation",
            "sourceLabel": "Federal Register — Presidential Memorandum of August 8, 2020, 85 FR 49587, section 2",
            "sourceUrl": "https://www.federalregister.gov/documents/2020/08/13/2020-17899/deferring-payroll-tax-obligations-in-light-of-the-ongoing-covid-19-disaster",
            "note": "Section 2 of the memorandum directs the Secretary of the Treasury to defer the withholding, deposit and payment of the tax imposed by 26 U.S.C. 3101(a) \"on wages or compensation, as applicable, paid during the period of September 1, 2020, through December 31, 2020\" — an end date the document sets for itself. The register carries no continuation and no later instrument extending that window, so the deferral authority ran out on the date named rather than being revoked. This row reads the memorandum's own timetable and the absence of any register entry extending it; it says nothing about any challenge to the memorandum, and it is not a statement about whether the deferred tax was ever forgiven, which section 4 left to Congress and Congress did not do."
          }
        ],
        "issues": [
          {
            "issueKey": "lower_taxes",
            "direction": "advances",
            "isPrimary": true,
            "weight": 50,
            "plain": "Directed Treasury to defer — not forgive — the employee share of Social Security payroll tax for lower-paid workers for the last four months of 2020, and to explore legislation wiping out the deferred amount.",
            "rationale": "Section 2 directs the Secretary of the Treasury to use the authority of 26 U.S.C. 7508A to defer withholding, deposit and payment of the tax imposed by 26 U.S.C. 3101(a) on wages paid September 1 through December 31, 2020 for employees generally earning less than $4,000 per biweekly pay period; section 4 directs the Secretary to \"explore avenues, including legislation, to eliminate the obligation to pay the taxes deferred.\" Mapped at reduced weight and described in `plain` as a deferral because that is what it is — the obligation was postponed by executive action, not cut, and only Congress could have eliminated it."
          },
          {
            "issueKey": "tax_middle_class",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Aimed the deferral at workers earning under roughly $104,000 annually, so the relief it delivered was bounded to middle- and lower-income paychecks.",
            "counts": "This issue is about where tax relief lands rather than how large it is. The deferral's eligibility ceiling, roughly $104,000 in annual pay, is what puts it here alongside the lower-taxes filing.",
            "rationale": "Section 2 limits the deferral to employees \"generally less than $4,000 during a bi-weekly pay period, or the equivalent threshold amount with respect to other pay periods,\" which is the income bound that makes this a household-side mapping rather than a general rate mapping. Weighted level with the lower_taxes mapping rather than above it: the income bound is what makes this a household-side reading, but it is the same single act of deferral, and the primary mapping is the one that names the mechanism."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13950",
        "executiveOrderNumber": 13950,
        "title": "Combating Race and Sex Stereotyping",
        "actedAt": "2020-09-22",
        "publishedAt": "2020-09-28",
        "term": "45",
        "frCitation": "85 FR 60683",
        "frDocumentNumber": "2020-21534",
        "sourceUrl": "https://www.federalregister.gov/documents/2020/09/28/2020-21534/combating-race-and-sex-stereotyping",
        "sourceLabel": "Federal Register — Executive Order 13950, 85 FR 60683",
        "issues": [
          {
            "issueKey": "end_dei",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Required a clause in every new federal contract barring workplace training that teaches race or sex stereotyping, and listed the concepts that clause covers. It uses contracting terms to reach training inside private employers.",
            "rationale": "Section 4 requires every Government contracting agency to write into each new contract a clause providing that 'the contractor shall not use any workplace training that inculcates in its employees any form of race or sex stereotyping or any form of race or sex scapegoating', and then enumerates the concepts that clause covers."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2020-09-28",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13950 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2020/09/28/2020-21534/combating-race-and-sex-stereotyping",
            "note": "Signed September 22, 2020 and published September 28, 2020 at 85 FR 60683. Unrevoked as of that date on the register's own disposition record. This is a statement about the register's record of presidential action and is not a statement about any challenge to the order."
          },
          {
            "status": "rescinded",
            "effectiveAt": "2021-01-20",
            "authority": "Executive Order 13985 of January 20, 2021, signed by the succeeding President",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13950 document record, disposition notes",
            "sourceUrl": "https://www.federalregister.gov/documents/2020/09/28/2020-21534/combating-race-and-sex-stereotyping",
            "note": "The disposition note on the register's own record for this document reads: 'See: EO 11246, September 24, 1965; EO 14185, January 27, 2025' and 'Revoked by: EO 13985, January 20, 2021'. The order no longer stands. Revocation by a later President is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13951",
        "executiveOrderNumber": 13951,
        "title": "An America-First Healthcare Plan",
        "actedAt": "2020-09-24",
        "term": "45",
        "sourceUrl": "https://www.federalregister.gov/documents/2020/10/01/2020-21914/an-america-first-healthcare-plan",
        "sourceLabel": "Federal Register — Executive Order 13951, 85 FR 62179",
        "frCitation": "85 FR 62179",
        "frDocumentNumber": "2020-21914",
        "publishedAt": "2020-10-01",
        "issues": [
          {
            "issueKey": "healthcare_costs",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Set a deadline for ending surprise medical bills — telling HHS to reach a deal with Congress by the end of 2020 and to act administratively if Congress did not — and ordered hospital billing conduct published on Medicare’s comparison site.",
            "rationale": "Section 4 is titled \"Lowering Healthcare Costs for Americans.\" Section 4(b)(i) directs the Secretary of Health and Human Services to \"work with the Congress to reach a legislative solution by December 31, 2020\" on surprise billing; 4(b)(ii) directs administrative action \"in the event a legislative solution is not reached\" to prevent a patient receiving a bill for unforeseeable out-of-pocket expenses; 4(b)(iii) directs the Medicare.gov Hospital Compare site to be updated within 180 days to show whether a hospital complies with the Hospital Price Transparency Final Rule, whether it issues itemized discharge receipts, and how often it sues patients, garnishes wages or places liens on homes. Section 4(a) directs expanded access to affordable medicines."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2020-10-01",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13951 document record, 85 FR 62179",
            "sourceUrl": "https://www.federalregister.gov/documents/2020/10/01/2020-21914/an-america-first-healthcare-plan",
            "note": "Signed September 24, 2020 and published October 1, 2020 at 85 FR 62179. The register’s disposition record for this document carries twelve cross-references to other health orders of the same term and no entry revoking or superseding it, so it stands as published on that record. This is a statement about the register’s record of presidential action and is not a statement about any challenge to the order."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13957",
        "executiveOrderNumber": 13957,
        "title": "Creating Schedule F in the Excepted Service",
        "actedAt": "2020-10-21",
        "publishedAt": "2020-10-26",
        "term": "45",
        "frCitation": "85 FR 67631",
        "frDocumentNumber": "2020-23780",
        "sourceUrl": "https://www.federalregister.gov/documents/2020/10/26/2020-23780/creating-schedule-f-in-the-excepted-service",
        "sourceLabel": "Federal Register — Executive Order 13957, 85 FR 67631",
        "issues": [
          {
            "issueKey": "civil_service_control",
            "direction": "advances",
            "isPrimary": true,
            "weight": 95,
            "plain": "Created Schedule F, moving career federal jobs that shape policy into the excepted service and switching off the civil-service hiring and removal rules for them. Making those posts removable at will is what this issue is about.",
            "rationale": "Section 3 directs that appointments to positions of a confidential, policy-determining, policy-making or policy-advocating character that are not normally subject to change as a result of a Presidential transition shall be made under Schedule F of the excepted service. Section 4(a)(i) amends 5 CFR 6.2 to add that schedule to the list of positions OPM excepts from the competitive service, defining it as 'Positions of a confidential, policy-determining, policy-making, or policy-advocating character not normally subject to change as a result of a Presidential transition'. Section 4(a)(ii) amends 5 CFR 6.4 to read that, except as required by statute, 'the Civil Service Rules and Regulations shall not apply to removals from positions listed in Schedules A, C, D, E, or F'. Section 1 states the finding it rests on: that conditions of good administration make necessary an exception to the competitive hiring rules and examinations for career positions of that character, and similarly make necessary excepting such positions from the adverse action procedures set forth in chapter 75 of title 5. Creating an excepted category for career policy-influencing positions and detaching the removal rules from it is the mechanism this key exists to record."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2020-10-26",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13957 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2020/10/26/2020-23780/creating-schedule-f-in-the-excepted-service",
            "note": "Signed October 21, 2020 and published October 26, 2020 at 85 FR 67631. Unrevoked as of that date on the register's own disposition record. This is a statement about the register's record of presidential action and is not a statement about any challenge to the order."
          },
          {
            "status": "rescinded",
            "effectiveAt": "2021-01-22",
            "authority": "Executive Order 14003 of January 22, 2021, signed by the succeeding President",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13957 document record, disposition notes",
            "sourceUrl": "https://www.federalregister.gov/documents/2020/10/26/2020-23780/creating-schedule-f-in-the-excepted-service",
            "note": "The first line of the disposition note on the register's own record for this document reads: 'Revoked by: EO 14003, January 22, 2021'. Ninety-three days after it was published the order no longer stood, and for the four years that followed this was where its history ended. It is filed as its own row rather than folded into the row after it because a standing that was later undone still happened, and the append-only log is what makes that visible. Revocation by a later President is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it."
          },
          {
            "status": "in_force",
            "effectiveAt": "2025-01-20",
            "authority": "Executive Order 14171 of January 20, 2025, which reinstated it with full force and effect",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13957 document record, disposition notes",
            "sourceUrl": "https://www.federalregister.gov/documents/2020/10/26/2020-23780/creating-schedule-f-in-the-excepted-service",
            "note": "THE CURRENT STANDING. The disposition note on the register's own record for this document carries three lines: 'Revoked by: EO 14003, January 22, 2021', 'Reinstated by: EO 14171, January 20, 2025' and 'Amended by: EO 14171, January 21, 2025; EO 14410, June 3, 2026'. Section 2 of Executive Order 14171 reads that this order 'is hereby immediately reinstated with full force and effect, subject to the amendments described in section 3 of this order; provided that the date of this order shall be treated as the date of Executive Order 13957'. A first-term order struck out by the succeeding President and restored on the first day of the next term is the reason the term filter exists, and it is the reason this document was worth an issue key. READ THE LIMIT: reinstatement by a later President is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it. There is litigation over this policy and it is disclosed where it belongs — the union's amended complaint names the 2025 order and the 2026 order as the instruments it asks the court to hold unlawful, and it recites this document as history, so the challenged standing sits on those two rows and not on this one."
          }
        ]
      },
      {
        "actionClass": "vetoed_law",
        "documentId": "H.R. 6395 (116th Congress)",
        "measureNumber": "H.R. 6395",
        "congress": 116,
        "chamber": "house",
        "title": "William M. (Mac) Thornberry National Defense Authorization Act for Fiscal Year 2021",
        "actedAt": "2020-12-23",
        "term": "45",
        "sourceUrl": "https://www.congress.gov/bill/116th-congress/house-bill/6395",
        "sourceLabel": "Congress.gov — H.R. 6395, 116th Congress",
        "issues": [
          {
            "issueKey": "america_first",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Vetoed the annual defense authorization, returning the Pentagon's funding levels and troop strengths to the House unsigned rather than enacting them.",
            "counts": "The stated position pairs America First with backing the armed forces, and the annual defense authorization is the bill that sets the Pentagon's funding levels and troop strengths. That is why an action taken on it is filed here.",
            "rationale": "The direction recorded here describes the MEASURE, not the action taken against it. H.R. 6395 is the annual defense authorization: its long title is 'An Act to authorize appropriations for fiscal year 2021 for military activities of the Department of Defense, for military construction, and for defense activities of the Department of Energy, to prescribe military personnel strengths for such fiscal year, and for other purposes'. Funding and manning the armed forces at the level the Department asked for is what the stated position's commitment to the military is about, so the measure advances this issue. The record engine inverts a blocking action, so the veto itself reads the other way — it returned that authorization to the House without approval."
          }
        ],
        "status": [
          {
            "status": "overridden",
            "effectiveAt": "2020-12-28",
            "authority": "The House of Representatives, on the question of passage, the objections of the President to the contrary notwithstanding",
            "basis": "congressional_action_record",
            "sourceLabel": "Clerk of the House — electronic record for Roll No. 253 of 2020, 116th Congress, 2nd session",
            "sourceUrl": "https://clerk.house.gov/evs/2020/roll253.xml",
            "note": "THE FIRST OF THE TWO CHAMBERS, filed as its own row so the override is not presented as a single event. The Clerk's record for December 28, 2020 gives the question as 'On Passage, Objections of the President to the Contrary Notwithstanding', the measure as H R 6395 and the result as 'Passed', with 322 in favour and 87 against — past the two-thirds threshold Article I, section 7 sets. On its own this makes no law: a measure returned without approval needs both chambers, and the row after it is where the second one acts. This states what the House did with the returned bill and says nothing about any challenge to the veto or to the measure."
          },
          {
            "status": "overridden",
            "effectiveAt": "2021-01-01",
            "authority": "The Senate, completing reconsideration under Article I, section 7, and the measure's approval as Public Law 116-283",
            "basis": "congressional_action_record",
            "sourceLabel": "GovInfo — Public Law 116-283, enrolled text as published by GPO, 134 Stat. 3388 (reconsideration resolutions at 134 Stat. 4868)",
            "sourceUrl": "https://www.govinfo.gov/content/pkg/PLAW-116publ283/html/PLAW-116publ283.htm",
            "note": "THE CURRENT STANDING, AND THE WHOLE POINT OF THE TOKEN: THE VETO DID NOT HOLD. The bill was returned to the House without approval on December 23, 2020; the House reconsidered it on December 28 and the Senate on January 1, and the enrolled text prints both resolutions — 'Resolved, That the said bill do pass, two-thirds of the House of Representatives agreeing to pass the same' and 'Resolved, That the said bill do pass, two-thirds of the Senators present having agreed to pass the same'. Its LEGISLATIVE HISTORY block names the December 23 veto message, the December 28 House reconsideration and the January 1 Senate reconsideration. The measure became Public Law 116-283, approved January 1, 2021, at 134 Stat. 3388. One document is cited here rather than two because this one establishes both facts the standing rests on — that the Senate acted and that the measure became law; the Senate's own record of the question is named in _verificationPass.wave9. READ THIS EXACTLY AS NARROWLY AS IT IS WRITTEN. It states what Congress did with the returned bill and what became of the measure. It is not a court holding anything unlawful, it is not a judgment about the Act or about the reasons the veto gave, and it is not a win or a loss on the subject of the Act — Axis A already reports the direction of the act, and this axis reports only what became of it. It says nothing about any challenge to the measure."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14150",
        "executiveOrderNumber": 14150,
        "title": "America First Policy Directive to the Secretary of State",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/29/2025-01952/america-first-policy-directive-to-the-secretary-of-state",
        "sourceLabel": "Federal Register — Executive Order 14150, 90 FR 8337",
        "frCitation": "90 FR 8337",
        "frDocumentNumber": "2025-01952",
        "publishedAt": "2025-01-29",
        "issues": [
          {
            "issueKey": "america_first",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Directed the Secretary of State to bring the Department's policies, programs, personnel and operations into line with putting American interests first. It sets the doctrine as an operating instruction, not a statement.",
            "counts": "This is where the doctrine stops being a slogan: the Secretary of State is directed to bring the Department's policies, programs, personnel and operations into line with putting American interests first.",
            "rationale": "Section 1 provides that from that day forward the foreign policy of the United States shall champion core American interests and always put America and American citizens first; section 2 directs the Secretary of State to issue guidance bringing the Department's policies, programs, personnel and operations in line with it."
          },
          {
            "issueKey": "america_first_fp",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Applies the America-First test to the State Department as a whole — the frame the same-day foreign-aid order then carries out on one program.",
            "counts": "This issue is about aid and commitments abroad. The order sets the standard they are to be judged by across the whole Department of State, which is the frame the same-day foreign-aid order then applies to one program.",
            "rationale": "Sets the doctrine that the foreign-aid realignment order signed the same day carries out, at the level of the Department of State as a whole rather than of one program."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-29",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14150 document record, 90 FR 8337",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/29/2025-01952/america-first-policy-directive-to-the-secretary-of-state",
            "note": "The register's disposition record for this order carries two cross-references — back to Executive Order 13985 of January 20, 2021, which it displaces, and forward to a memorandum of July 15, 2025 — and no entry revoking or superseding it, so it stands as published. This is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14151",
        "executiveOrderNumber": 14151,
        "title": "Ending Radical and Wasteful Government DEI Programs and Preferencing",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/29/2025-01953/ending-radical-and-wasteful-government-dei-programs-and-preferencing",
        "sourceLabel": "Federal Register — Executive Order 14151, 90 FR 8339",
        "frCitation": "90 FR 8339",
        "frDocumentNumber": "2025-01953",
        "publishedAt": "2025-01-29",
        "issues": [
          {
            "issueKey": "end_dei",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Ordered federal diversity, equity and inclusion offices, positions, programs, grants and contracts shut down across the executive branch.",
            "rationale": "Directs the termination of federal diversity, equity and inclusion offices, positions, programs and related grants and contracts.",
            "circularWithStance": true,
            "circularNote": "The stance card on this issue cites this order's own subject — \"Signed executive orders ending federal DEI programs and preferencing\" — and links the order itself. No other action on file reaches this issue, so it stands as coverage rather than as a test."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2026-02-06",
            "authority": "U.S. Court of Appeals for the Fourth Circuit",
            "basis": "court_ruling",
            "sourceLabel": "Fourth Circuit — National Association of Diversity Officers in Higher Education v. Trump, No. 25-1189 (published opinion, Feb. 6, 2026)",
            "sourceUrl": "https://storage.courtlistener.com/pdf/2026/02/06/natl._assoc._of_diversity_officers_in_higher_edu._v._donald_trump.pdf",
            "caseUrl": "https://www.courtlistener.com/opinion/10785644/natl-assoc-of-diversity-officers-in-higher-edu-v-donald-trump/",
            "note": "The facial challenge to this order reached judgment: the Fourth Circuit VACATED the district court's preliminary injunction and remanded for further proceedings, so no injunction against the order is in effect. Read from the court's own published opinion, which closes 'we vacate the district court's order granting plaintiffs' motion for a preliminary injunction, and remand for further proceedings. VACATED AND REMANDED'. The case continues on remand; a later ruling would arrive as a further row in this log rather than a change to this one."
          },
          {
            "status": "partly_blocked",
            "effectiveAt": "2025-02-21",
            "authority": "U.S. District Court for the District of Maryland (Judge Adam B. Abelson)",
            "basis": "court_ruling",
            "sourceLabel": "D. Md. — National Association of Diversity Officers in Higher Education v. Trump, No. 1:25-cv-00333-ABA, Preliminary Injunction of Feb. 21, 2025 (ECF 45)",
            "sourceUrl": "https://storage.courtlistener.com/recap/gov.uscourts.mdd.575287/gov.uscourts.mdd.575287.45.0_5.pdf",
            "caseUrl": "https://www.courtlistener.com/docket/69607847/national-association-of-diversity-officers-in-higher-education-v-trump/",
            "note": "BACKFILL — the first standing this order held, appended behind the current one. 'The Motion is GRANTED IN PART and DENIED IN PART': the court preliminarily enjoined this order's Section 2(b)(i), the Termination Provision, in part — together with two provisions of a different order, EO 14173, which are not this row's subject. Partly blocked and not blocked: one provision of this order was enjoined and the rest was not, and the Enjoined Parties are 'Defendants other than the President' and those acting in concert with them, not the President himself. Read from the injunction order itself, not from the accompanying memorandum opinion (ECF 44)."
          },
          {
            "status": "in_force",
            "effectiveAt": "2025-03-14",
            "authority": "U.S. Court of Appeals for the Fourth Circuit",
            "basis": "court_ruling",
            "sourceLabel": "Fourth Circuit — National Association of Diversity Officers in Higher Education v. Trump, No. 25-1189, Order of Mar. 14, 2025 granting a stay pending appeal (D. Md. ECF 73)",
            "sourceUrl": "https://storage.courtlistener.com/recap/gov.uscourts.mdd.575287/gov.uscourts.mdd.575287.73.0_2.pdf",
            "caseUrl": "https://www.courtlistener.com/docket/69607847/national-association-of-diversity-officers-in-higher-education-v-trump/",
            "note": "BACKFILL — 'we grant the government's motion for a stay of the preliminary injunction', entered at the direction of Chief Judge Diaz with the concurrence of Judges Harris and Rushing, applying the Nken v. Holder factors. The injunction stopped operating, so the order was operative again — which is why this row reads in force. A STAY IS NOT A MERITS RULING: the same order set an expedited briefing schedule and the appeal remained pending until the February 6, 2026 decision above, which is the row that resolved it. This row is what 'in force' is licensed to mean here and no more."
          },
          {
            "status": "in_force",
            "effectiveAt": "2026-06-30",
            "authority": "U.S. District Court for the District of Maryland (Judge Adam B. Abelson)",
            "basis": "court_ruling",
            "sourceLabel": "D. Md. — National Association of Diversity Officers in Higher Education v. Trump, No. 1:25-cv-00333-ABA, Order of June 30, 2026 dismissing the case (ECF 107)",
            "sourceUrl": "https://storage.courtlistener.com/recap/gov.uscourts.mdd.575287/gov.uscourts.mdd.575287.107.0.pdf",
            "caseUrl": "https://www.courtlistener.com/docket/69607847/national-association-of-diversity-officers-in-higher-education-v-trump/",
            "note": "THE CURRENT STANDING, found while verifying the docket for the backfill above and appended rather than folded into the earlier row. On remand the plaintiffs filed a notice of voluntary dismissal without prejudice and the court accepted it: 'it is hereby ORDERED that the notice is ACCEPTED. The Clerk is directed to CLOSE this case.' The case is closed and no injunction against this order is in effect. WITHOUT PREJUDICE and by the plaintiffs' own choice — no court held this order lawful, and this row does not say one did. It supersedes the February 6, 2026 row's closing sentence ('the case continues on remand'), which was true when written; the earlier row stays as filed because the log is append-only."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14153",
        "executiveOrderNumber": 14153,
        "title": "Unleashing Alaska's Extraordinary Resource Potential",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/29/2025-01955/unleashing-alaskas-extraordinary-resource-potential",
        "sourceLabel": "Federal Register — Executive Order 14153, 90 FR 8347",
        "frCitation": "90 FR 8347",
        "frDocumentNumber": "2025-01955",
        "publishedAt": "2025-01-29",
        "issues": [
          {
            "issueKey": "lands_energy",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Directed Interior, Agriculture, Energy and Commerce to speed permitting and leasing in Alaska and reopen federal acreage there to resource development.",
            "rationale": "Directs the Secretaries of the Interior, Agriculture, Energy and Commerce to expedite permitting and leasing for energy and natural-resource projects in Alaska and to reopen federal acreage there to development."
          },
          {
            "issueKey": "energy_production",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Tells agencies to prioritize developing Alaska's liquefied natural gas, including moving it to other states and to allied nations — added supply is the point.",
            "counts": "Alaska is the order's subject; output is this issue's. They meet at the liquefied natural gas directive, where agencies are told to prioritize developing it and moving it to other states and allied nations.",
            "rationale": "Section 3 directs agencies to prioritise the development of Alaska's liquefied natural gas potential, including the transport of that gas to other regions of the United States and to allied nations."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-20",
            "authority": "President of the United States",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14153 document record, 90 FR 8347",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/29/2025-01955/unleashing-alaskas-extraordinary-resource-potential",
            "note": "Published at 90 FR 8347. The disposition record for this document is empty — no later presidential action revokes, supersedes or amends it — so it stands as published. That is a reading of the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14154",
        "executiveOrderNumber": 14154,
        "title": "Unleashing American Energy",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/29/2025-01956/unleashing-american-energy",
        "sourceLabel": "Federal Register — Executive Order 14154, 90 FR 8353",
        "frCitation": "90 FR 8353",
        "frDocumentNumber": "2025-01956",
        "publishedAt": "2025-01-29",
        "issues": [
          {
            "issueKey": "energy_production",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Directed agencies to expedite oil, gas and mineral permitting and leasing and to strip out rules that slow domestic production.",
            "rationale": "Directs agencies to expedite oil, gas and mineral permitting and leasing and to remove regulatory barriers to domestic energy production.",
            "circularWithStance": true,
            "circularNote": "The stance card on this issue cites this order by title — \"Signed the 'Unleashing American Energy' and 'National Energy Emergency' executive orders\". The issue is tested instead by Public Law 119-21, which that card does not name."
          },
          {
            "issueKey": "climate_action",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 55,
            "plain": "Revoked the previous administration's climate executive orders, including the ones setting federal emissions and clean-energy direction.",
            "counts": "The order's own subject is domestic energy. It reaches this issue by revocation rather than by rulemaking: the previous administration's climate orders, including those setting federal emissions and clean-energy direction, are withdrawn.",
            "rationale": "Revokes the previous administration's climate executive orders. The Federal Register disposition record for this document lists the revocations by number, including EO 13990 and EO 14008."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-20",
            "authority": "President of the United States",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14154 document record, 90 FR 8353",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/29/2025-01956/unleashing-american-energy",
            "note": "Published at 90 FR 8353 and not revoked or superseded by any later presidential action in the Federal Register's disposition record for this document. That is the whole of the claim: it describes the order's status in the register, NOT the outcome of any challenge to it. This pass found no ruling enjoining EO 14154 itself; the litigation it appears in concerns agency implementation of funding provisions, and the appellate ruling there (4th Cir. No. 25-1575, decided 2026-01-21) vacated the district court's injunctions rather than extending them."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14156",
        "executiveOrderNumber": 14156,
        "title": "Declaring a National Energy Emergency",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/29/2025-02003/declaring-a-national-energy-emergency",
        "sourceLabel": "Federal Register — Executive Order 14156, 90 FR 8433",
        "frCitation": "90 FR 8433",
        "frDocumentNumber": "2025-02003",
        "publishedAt": "2025-01-29",
        "issues": [
          {
            "issueKey": "energy_production",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Declared a national energy emergency so agencies can use emergency powers to fast-track production, transport, refining and generation.",
            "rationale": "Declares a national energy emergency and directs agencies to use emergency authorities to expedite domestic energy production, transportation, refining and generation.",
            "circularWithStance": true,
            "circularNote": "The stance card on this issue cites this order by title and opens by narrating it — \"Declared a national energy emergency at the start of his second term\". The issue is tested instead by Public Law 119-21, which that card does not name."
          },
          {
            "issueKey": "lands_energy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Puts Clean Water Act and Endangered Species Act reviews for energy projects on federal land and water onto emergency timelines.",
            "counts": "This issue is about energy development on federal land and water. The emergency reaches it procedurally rather than by opening acreage — Clean Water Act and Endangered Species Act reviews for those projects move onto emergency timelines.",
            "rationale": "Sections 4 and 5 direct emergency Clean Water Act and Rivers and Harbors Act permitting by the Army Corps of Engineers and emergency Endangered Species Act consultation procedures for energy projects on federal land and water."
          },
          {
            "issueKey": "climate_action",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 55,
            "plain": "The emergency's own definition of energy lists oil, gas, coal, uranium, hydropower and critical minerals but leaves out wind and solar, so the fast-track procedures are unavailable to them.",
            "counts": "What the order leaves out is why it is filed here. Its definition of energy runs to oil, gas, coal, uranium, hydropower and critical minerals and stops, so wind and solar cannot reach the fast-track procedures it creates.",
            "rationale": "Section 8(a) defines the 'energy' the emergency covers as crude oil, natural gas, lease condensates, natural gas liquids, refined petroleum products, uranium, coal, biofuels, geothermal heat, the kinetic movement of flowing water and critical minerals — wind and solar are absent from the definition, so the emergency's expedited procedures are unavailable to them."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-20",
            "authority": "President of the United States",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14156 document record, 90 FR 8433",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/29/2025-02003/declaring-a-national-energy-emergency",
            "note": "Published at 90 FR 8433 and carrying no revocation in the Federal Register's disposition record for this document. That is the whole of the claim: it describes the order's status in the register, NOT the outcome of any challenge to it. The later rows in this log are what report the challenge."
          },
          {
            "status": "in_force",
            "effectiveAt": "2026-01-12",
            "authority": "President of the United States",
            "basis": "register_continuation",
            "sourceLabel": "Federal Register — Continuation of the National Emergency With Respect to Energy, 91 FR 1667 (doc 2026-00732), signed Jan. 12, 2026",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/01/14/2026-00732/continuation-of-the-national-emergency-with-respect-to-energy",
            "note": "A National Emergencies Act declaration expires after one year unless it is continued, so this row exists to answer a question the first row cannot: the order did not lapse on January 20, 2026. The notice states 'I am continuing for 1 year the national emergency declared in Executive Order 14156', under 50 U.S.C. 1622(d). CITATION CORRECTION: the Federal Register's own disposition note for EO 14156 cites this as 'Notice of January 12, 2026 (91 FR 1661)', but 91 FR 1661 is a different document (doc 2026-00698, a Foreign Assistance Act delegation). The continuation is doc 2026-00732 at 91 FR 1667, which is what this row cites and what was read. A continuation says nothing about any challenge to the order."
          },
          {
            "status": "challenged_unverified",
            "effectiveAt": "2026-01-30",
            "authority": "Challenge pending — U.S. District Court for the Western District of Washington (State of Washington v. Trump, No. 2:25-cv-00869-JNW)",
            "basis": "pending_litigation",
            "sourceLabel": "W.D. Wash. — State of Washington v. Trump, No. 2:25-cv-00869-JNW, First Amended and Supplemental Complaint (ECF 55, filed Jan. 30, 2026)",
            "sourceUrl": "https://storage.courtlistener.com/recap/gov.uscourts.wawd.348016/gov.uscourts.wawd.348016.55.0.pdf",
            "caseUrl": "https://www.courtlistener.com/docket/70238539/state-of-washington-v-trump/",
            "note": "THE CURRENT STANDING, and it is a statement about this file rather than about the order. Seventeen States are suing over this order; its paragraph 1 reads 'This case concerns an Executive Order issued on January 20, 2025, EO 14156, 90 Fed. Reg. 8433 (January 29, 2025)', and the prayer for relief asks the court to declare EO 14156 unlawful and to enjoin the agencies implementing it. The docket was filed May 9, 2025 and is not terminated; as read in this pass it carries no preliminary-injunction ruling and no ruling on the pending motion to dismiss. So no court has stopped this order and no court has upheld it — 'in force' would assert the second of those, which is why this row does not say it. Dated to the operative amended complaint, the document actually read, rather than to the docket's filing date."
          },
          {
            "status": "challenged_unverified",
            "effectiveAt": "2026-06-04",
            "authority": "Challenge pending — U.S. District Court for the Western District of Washington (State of Washington v. Trump, No. 2:25-cv-00869-JNW)",
            "basis": "pending_litigation",
            "sourceLabel": "W.D. Wash. — State of Washington v. Trump, No. 2:25-cv-00869-JNW, Defendants' Reply in Support of Their Motion to Dismiss (ECF 101, filed June 4, 2026)",
            "sourceUrl": "https://storage.courtlistener.com/recap/gov.uscourts.wawd.348016/gov.uscourts.wawd.348016.101.0.pdf",
            "caseUrl": "https://www.courtlistener.com/docket/70238539/state-of-washington-v-trump/",
            "note": "THE CURRENT STANDING. The token does not move; what moves is the date on which it was last checked, and for a coverage token that date IS the substantive claim — the row asserts the state of our file, so a file checked in January cannot speak for July. Re-read in this pass: the case is live and the dispositive motion is fully briefed and undecided. The document cited here is the defendants' reply in support of their own motion to dismiss under Rules 12(b)(1) and 12(b)(6), noted for June 4, 2026, arguing that the plaintiff States lack standing, that their claims could only be ripe in a challenge to a particular project, and that no final agency action exists. Every signed order on the docket through ECF 123 of July 30, 2026 is procedural — leave to appear, amicus leave, deadline stipulations, and a stay during a lapse of appropriations. So the position is unchanged and stated the same way: no court has stopped this order and no court has upheld it. The absence of a ruling is what this pass searched for and did not find, which is not a guarantee that none exists."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14159",
        "executiveOrderNumber": 14159,
        "title": "Protecting the American People Against Invasion",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/29/2025-02006/protecting-the-american-people-against-invasion",
        "sourceLabel": "Federal Register — Executive Order 14159, 90 FR 8443",
        "frCitation": "90 FR 8443",
        "frDocumentNumber": "2025-02006",
        "publishedAt": "2025-01-29",
        "issues": [
          {
            "issueKey": "deportations",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Directed Homeland Security to prioritize removals, restore the programs that deputize state and local officers for interior enforcement, and expand detention while removals are pending.",
            "rationale": "Directs the Department of Homeland Security to prioritize removal of those present without authorization, to restore programs enlisting State and local officers in interior enforcement, and to expand detention capacity pending removal."
          },
          {
            "issueKey": "border_security",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Builds out the detention and expedited-removal machinery behind the border regime, so people apprehended are held rather than released inland.",
            "counts": "The order's subject is interior enforcement and this issue is about the border itself. They meet at detention capacity and expedited removal, which is the machinery the border regime depends on downstream of an apprehension.",
            "rationale": "Directs the enforcement machinery behind the border regime, including expanded detention and the use of expedited removal to the extent the statute allows."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-29",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14159 document record, 90 FR 8443",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/29/2025-02006/protecting-the-american-people-against-invasion",
            "note": "Issued January 20, 2025 and published January 29, 2025. The register's disposition record shows this order revoking Executive Orders 13993, 14010, 14011 and 14012, and carries cross-references to two later orders but no entry revoking or superseding this one, so it stands as published. This says nothing about any challenge to the order."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14162",
        "executiveOrderNumber": 14162,
        "title": "Putting America First in International Environmental Agreements",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/30/2025-02010/putting-america-first-in-international-environmental-agreements",
        "sourceLabel": "Federal Register — Executive Order 14162, 90 FR 8455",
        "frCitation": "90 FR 8455",
        "frDocumentNumber": "2025-02010",
        "publishedAt": "2025-01-30",
        "issues": [
          {
            "issueKey": "climate_action",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 100,
            "plain": "Ordered immediate written notice of U.S. withdrawal from the Paris Agreement and from other commitments made under the UN climate convention.",
            "counts": "The Paris Agreement is the framework this issue is organized around. Giving written notice of withdrawal from it, and from other commitments under the UN climate convention, is action on the issue itself rather than on any single rule.",
            "rationale": "Section 3 directs the United States Ambassador to the United Nations to submit immediate written notice of withdrawal from the Paris Agreement and from any other commitment made under the United Nations Framework Convention on Climate Change.",
            "circularWithStance": true,
            "circularNote": "The stance card on this issue gives its evidence as \"Executive Order withdrawing from the Paris Agreement\", which is a description of this document and nothing else. The issue keeps two independent tests it does not name — Executive Order 14261 and Public Law 119-21."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-20",
            "authority": "President of the United States",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14162 document record, 90 FR 8455",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/30/2025-02010/putting-america-first-in-international-environmental-agreements",
            "note": "Published at 90 FR 8455. The disposition record for this document carries a cross-reference to a later presidential memorandum and no entry revoking or superseding the order, so it stands as published by later presidential action. This is a reading of the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14164",
        "executiveOrderNumber": 14164,
        "title": "Restoring the Death Penalty and Protecting Public Safety",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/30/2025-02012/restoring-the-death-penalty-and-protecting-public-safety",
        "sourceLabel": "Federal Register — Executive Order 14164, 90 FR 8463",
        "frCitation": "90 FR 8463",
        "frDocumentNumber": "2025-02012",
        "publishedAt": "2025-01-30",
        "issues": [
          {
            "issueKey": "tough_on_crime",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Directed the Attorney General to seek the federal death penalty for capital crimes, and specifically for the murder of a law-enforcement officer and for capital crimes by people in the country unlawfully.",
            "rationale": "Directs the Attorney General to pursue the death penalty for federal capital crimes and to seek it in particular for the murder of a law-enforcement officer and for capital crimes committed by people unlawfully present in the United States."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-20",
            "authority": "President of the United States",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14164 document record, 90 FR 8463",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/30/2025-02012/restoring-the-death-penalty-and-protecting-public-safety",
            "note": "Published at 90 FR 8463. The disposition record for this document is empty — no later presidential action revokes or supersedes it — so it stands as published. This reports the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14165",
        "executiveOrderNumber": 14165,
        "title": "Securing Our Borders",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/30/2025-02015/securing-our-borders",
        "sourceLabel": "Federal Register — Executive Order 14165, 90 FR 8467",
        "frCitation": "90 FR 8467",
        "frDocumentNumber": "2025-02015",
        "publishedAt": "2025-01-30",
        "issues": [
          {
            "issueKey": "border_security",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Ordered barrier construction restarted, personnel and detection technology deployed to hold operational control of the southern border, and apprehended crossers detained rather than released.",
            "rationale": "Directs resumption of physical barrier construction along the southern border, deployment of personnel and detection technology to maintain operational control of it, and detention rather than release of those apprehended crossing it."
          },
          {
            "issueKey": "deportations",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Directs removal of apprehended entrants and ends the practices that released them into the interior while their cases were pending.",
            "counts": "Border security is the order's subject; this issue is about what happens to people already apprehended. The order answers that directly — removal, and an end to the practices that released them into the interior while cases were pending.",
            "rationale": "Directs removal of apprehended entrants and termination of practices that released them into the interior pending proceedings."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-30",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14165 document record, 90 FR 8467",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/30/2025-02015/securing-our-borders",
            "note": "Issued January 20, 2025 and published January 30, 2025. The register's disposition record for this order is empty — no revocation, supersession or cross-reference entry of any kind — so it stands as published by later presidential action. This says nothing about any challenge to the order."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14169",
        "executiveOrderNumber": 14169,
        "title": "Reevaluating and Realigning United States Foreign Aid",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/30/2025-02091/reevaluating-and-realigning-united-states-foreign-aid",
        "sourceLabel": "Federal Register — Executive Order 14169, 90 FR 8619",
        "frCitation": "90 FR 8619",
        "frDocumentNumber": "2025-02091",
        "publishedAt": "2025-01-30",
        "issues": [
          {
            "issueKey": "america_first_fp",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Froze new foreign-aid obligations and payments pending review, and set the rule that no assistance goes out unless it is fully aligned with the President's foreign policy.",
            "counts": "Foreign assistance is the subject of this issue, and this order reaches it at the payment: new obligations and disbursements pause during review, and nothing goes out afterwards unless it aligns with the President's foreign policy.",
            "rationale": "Section 2 states as policy that no further United States foreign assistance shall be disbursed in a manner that is not fully aligned with the foreign policy of the President, and section 3 imposes an immediate pause on new obligations and disbursements pending review."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-20",
            "authority": "President of the United States",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14169 document record, 90 FR 8619",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/30/2025-02091/reevaluating-and-realigning-united-states-foreign-aid",
            "note": "Published at 90 FR 8619. The disposition record for this document carries a cross-reference to a later presidential memorandum and no entry revoking or superseding the order, so it stands as published by later presidential action. This order has been litigated over the funds it paused, and this row deliberately reports only the register: it is not a statement about any challenge to it, and no ruling is claimed here."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14171",
        "executiveOrderNumber": 14171,
        "title": "Restoring Accountability to Policy-Influencing Positions Within the Federal Workforce",
        "actedAt": "2025-01-20",
        "publishedAt": "2025-01-31",
        "term": "47",
        "frCitation": "90 FR 8625",
        "frDocumentNumber": "2025-02095",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/31/2025-02095/restoring-accountability-to-policy-influencing-positions-within-the-federal-workforce",
        "sourceLabel": "Federal Register — Executive Order 14171, 90 FR 8625",
        "issues": [
          {
            "issueKey": "civil_service_control",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Reinstated Schedule F under the name Schedule Policy/Career and added that employees in those jobs must faithfully implement administration policy, with failure to do so grounds for dismissal. This is the order that put the category back.",
            "rationale": "Section 2 reinstates Executive Order 13957 'immediately ... with full force and effect' and provides that the date of this order shall be treated as the date of that one. Section 3 amends it: subsection (a) replaces the letter 'F' throughout, where used to designate an excepted service schedule, with the words 'Policy/Career'; subsection (b)(ii) inserts the words 'competitive service and the' immediately before the words 'adverse action procedures', so the finding of necessity reaches both; subsection (c) narrows the schedule's definition to 'Career positions'; and subsection (f)(ii) adds a new section 6(b) providing that employees in or applicants for Schedule Policy/Career positions 'are required to faithfully implement administration policies to the best of their ability' and that 'Failure to do so is grounds for dismissal'. Section 4 directs the Director of the Office of Personnel Management to amend the Civil Service Regulations to rescind the changes made by the final rule of April 9, 2024, 89 Fed. Reg. 24982, that impede the purposes of Executive Order 13957, and holds 5 CFR part 302 subpart F and 5 CFR 210.102(b)(3) and (4) inoperative until that is done. Section 6 revokes Executive Order 14003, the order that had revoked Executive Order 13957. It carries the heaviest weight under this key because it is the instrument that put the category back."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-31",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14171 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/31/2025-02095/restoring-accountability-to-policy-influencing-positions-within-the-federal-workforce",
            "note": "Signed January 20, 2025 and published January 31, 2025 at 90 FR 8625. The disposition note on the register's own record for this document reads 'Reinstates: EO 13957, October 21, 2020', 'Revokes: EO 14003, January 22, 2021' and 'Amended by: EO 14410, June 3, 2026' — it has not been revoked or superseded by any later presidential action. This is a statement about the register's record of presidential action and is not a statement about any challenge to the order."
          },
          {
            "status": "challenged_unverified",
            "effectiveAt": "2026-06-17",
            "authority": "Challenge pending — U.S. District Court for the District of Columbia (National Treasury Employees Union v. Trump, No. 1:25-cv-00170-JMC)",
            "basis": "pending_litigation",
            "sourceLabel": "D.D.C. — National Treasury Employees Union v. Trump, No. 1:25-cv-00170-JMC, Amended Complaint for Declaratory and Injunctive Relief (ECF 30, filed June 17, 2026)",
            "sourceUrl": "https://storage.courtlistener.com/recap/gov.uscourts.dcd.276604/gov.uscourts.dcd.276604.30.0.pdf",
            "caseUrl": "https://www.courtlistener.com/docket/69560537/national-treasury-employees-union-v-trump/",
            "note": "THE CURRENT STANDING, and it is a statement about this file rather than about the order. The amended complaint was read in full in this pass. Its opening paragraph names this document — 'Exec. Order No. 14, 171, Restoring Accountability to Policy-Influencing Positions Within the Federal Workforce (Policy/Career Order) (90 Fed. Reg. 8625) (Jan. 31, 2025)' — and Counts 1 and 2 ask the court to hold that 'the initial Policy/Career Order and the Implementing Policy/Career Order' unlawful and ultra vires, on the grounds that they exceed the authority 5 U.S.C. 3302 gives the President and that they strip accrued and vested rights. The docket was opened on January 20, 2025, the day the order was signed; it is not terminated; its newest entry when read here was dated August 6, 2026; and it carries no ruling on this order — no preliminary injunction, no judgment, nothing beyond the pleadings and scheduling. A search of published opinions for this order and for Schedule Policy/Career returned no ruling either. So no court has stopped this order and no court has upheld it, and 'in force' would assert the second of those. Dated to the operative amended complaint, the document actually read, rather than to the docket's opening date. The absence of a ruling is what this pass searched for and did not find, which is not a guarantee that none exists."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Presidential Memorandum, 90 FR 8245",
        "title": "Delivering Emergency Price Relief for American Families and Defeating the Cost-of-Living Crisis",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/28/2025-01904/delivering-emergency-price-relief-for-american-families-and-defeating-the-cost-of-living-crisis",
        "sourceLabel": "Federal Register — Presidential Memorandum of January 20, 2025, 90 FR 8245",
        "frCitation": "90 FR 8245",
        "frDocumentNumber": "2025-01904",
        "publishedAt": "2025-01-28",
        "issues": [
          {
            "issueKey": "cost_living",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Directed every agency head to pursue actions lowering the cost of housing, health care, food and energy, and to report progress to the President's economic adviser every thirty days.",
            "counts": "A standing instruction to every agency aimed at the four categories this issue is about — housing, health care, food and energy.",
            "rationale": "Directs the heads of all executive departments and agencies to deliver emergency price relief and to pursue appropriate actions to lower the cost of housing, health care, food and energy, and to report to the Assistant to the President for Economic Policy every thirty days.",
            "circularWithStance": true,
            "circularNote": "The stance card on this issue quotes this document by title as its evidence — \"Signed the 'Delivering Emergency Price Relief for American Families' memorandum\" — so the pair cannot test itself. The issue is separately tested by the itemized pledge on it, which is scored against the Bureau of Labor Statistics consumer price index rather than against any document signed by the figure."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-20",
            "authority": "President of the United States",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Presidential Memorandum of January 20, 2025 document record, 90 FR 8245",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/28/2025-01904/delivering-emergency-price-relief-for-american-families-and-defeating-the-cost-of-living-crisis",
            "note": "Published at 90 FR 8245. The disposition record for this document is empty — no later presidential action revokes or supersedes it — so the direction to agencies stands as published. Standing describes the instrument, not its effect: this row asserts that the memorandum is on foot and asserts nothing about prices, and it is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Presidential Memorandum, 90 FR 8471",
        "title": "America First Trade Policy",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/30/2025-02032/america-first-trade-policy",
        "sourceLabel": "Federal Register — Presidential Memorandum of January 20, 2025, 90 FR 8471",
        "frCitation": "90 FR 8471",
        "frDocumentNumber": "2025-02032",
        "publishedAt": "2025-01-30",
        "issues": [
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Directed Commerce, Treasury and the Trade Representative to investigate persistent goods trade deficits and recommend remedies, including a global supplemental tariff and a new service to collect duties.",
            "rationale": "Directs the Secretary of Commerce, with the Treasury and the Trade Representative, to investigate the causes of persistent annual goods trade deficits and to recommend remedies including a global supplemental tariff, and directs the Treasury to report on the feasibility of an external revenue service to collect duties."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-30",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — America First Trade Policy document record, 90 FR 8471",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/30/2025-02032/america-first-trade-policy",
            "note": "The register's disposition record for this memorandum carries no revoking or superseding entry, so the direction to agencies stands as published. The later tariff actions it asked agencies to recommend have their own standing rows on their own documents; this row asserts only that the direction is on foot. This is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Proclamation 10886",
        "title": "Declaring a National Emergency at the Southern Border of the United States",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/29/2025-01948/declaring-a-national-emergency-at-the-southern-border-of-the-united-states",
        "sourceLabel": "Federal Register — Proclamation 10886, 90 FR 8327",
        "frCitation": "90 FR 8327",
        "frDocumentNumber": "2025-01948",
        "publishedAt": "2025-01-29",
        "issues": [
          {
            "issueKey": "border_security",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Declared a national emergency at the southern border and ordered armed-forces units there to support the Homeland Security mission.",
            "rationale": "Declares a national emergency at the southern border under the National Emergencies Act and directs the Secretaries of Defense and Homeland Security to order units of the armed forces to the border in support of the Department of Homeland Security's mission there."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-07-15",
            "authority": "President of the United States, by notice continuing the declared emergency",
            "basis": "register_continuation",
            "sourceLabel": "Federal Register — Notice on Declaring a National Emergency at the Southern Border of the United States, 90 FR 37371",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/08/04/2025-14789/notice-on-declaring-a-national-emergency-at-the-southern-border-of-the-united-states",
            "note": "A National Emergencies Act declaration expires one year after it is declared unless the President continues it. This notice, signed July 15, 2025 and published at 90 FR 37371, continues the emergency declared in this proclamation beyond its first anniversary, so it had not lapsed. A continuation is itself a presidential act: it establishes that the declaration is still on foot and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14173",
        "executiveOrderNumber": 14173,
        "title": "Ending Illegal Discrimination and Restoring Merit-Based Opportunity",
        "actedAt": "2025-01-21",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/31/2025-02097/ending-illegal-discrimination-and-restoring-merit-based-opportunity",
        "sourceLabel": "Federal Register — Executive Order 14173, 90 FR 8633",
        "frCitation": "90 FR 8633",
        "frDocumentNumber": "2025-02097",
        "publishedAt": "2025-01-31",
        "issues": [
          {
            "issueKey": "end_dei",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Revoked the 1965 order requiring affirmative action by federal contractors and directed agencies to end federal preference programs.",
            "rationale": "Revokes the executive order that imposed affirmative-action obligations on federal contractors and directs agencies to end federal preference programs. The Federal Register disposition record for this document enumerates the revocations by number, including EO 11246 of September 24, 1965 and EO 13672 of July 21, 2014."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-21",
            "authority": "President of the United States",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14173 document record, 90 FR 8633",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/31/2025-02097/ending-illegal-discrimination-and-restoring-merit-based-opportunity",
            "note": "Published at 90 FR 8633. The disposition record for this document lists the orders it revokes and carries no entry revoking or superseding it in turn, so it stands as published by later presidential action. That is the whole of the claim and it says nothing about any challenge to it."
          },
          {
            "status": "partly_blocked",
            "effectiveAt": "2025-02-21",
            "authority": "U.S. District Court for the District of Maryland (Judge Adam B. Abelson)",
            "basis": "court_ruling",
            "sourceLabel": "D. Md. — National Association of Diversity Officers in Higher Education v. Trump, No. 1:25-cv-00333-ABA, Preliminary Injunction of Feb. 21, 2025 (ECF 45)",
            "sourceUrl": "https://storage.courtlistener.com/recap/gov.uscourts.mdd.575287/gov.uscourts.mdd.575287.45.0_5.pdf",
            "caseUrl": "https://www.courtlistener.com/docket/69607847/national-association-of-diversity-officers-in-higher-education-v-trump/",
            "note": "BACKFILL — the first standing this order held, appended behind the current one. 'The Motion is GRANTED IN PART and DENIED IN PART.' Two provisions of this order were reached: Section 3(b)(iv), which the court calls the Certification Provision and which requires every contract and grant award to carry a term certifying that the counterparty operates no programs promoting DEI that violate Federal anti-discrimination law, and Section 4(b)(iii), the Enforcement Threat Provision, which directs a strategic enforcement plan under which each agency identifies up to nine potential civil compliance investigations. The Enjoined Parties — 'Defendants other than the President' and those in active concert with them — were ordered not to require any certification under the first or bring any enforcement action under the second. Partly blocked and not blocked: two provisions were enjoined and the rest of the order was not, and the President himself was not enjoined. Read from the injunction order itself (ECF 45), not from the accompanying memorandum opinion. The same order also enjoined a provision of EO 14151, which is that order's row and not this one's."
          },
          {
            "status": "in_force",
            "effectiveAt": "2025-03-14",
            "authority": "U.S. Court of Appeals for the Fourth Circuit",
            "basis": "court_ruling",
            "sourceLabel": "Fourth Circuit — National Association of Diversity Officers in Higher Education v. Trump, No. 25-1189, Order of Mar. 14, 2025 granting a stay pending appeal (D. Md. ECF 73)",
            "sourceUrl": "https://storage.courtlistener.com/recap/gov.uscourts.mdd.575287/gov.uscourts.mdd.575287.73.0_2.pdf",
            "caseUrl": "https://www.courtlistener.com/docket/69607847/national-association-of-diversity-officers-in-higher-education-v-trump/",
            "note": "BACKFILL — 'we grant the government's motion for a stay of the preliminary injunction'. The injunction stopped operating as to this order's two provisions along with everything else it covered, so the order was operative again. A STAY IS NOT A MERITS RULING and this row claims nothing beyond the operation of the order: the same order set an expedited briefing schedule and the appeal stayed pending until February 6, 2026."
          },
          {
            "status": "in_force",
            "effectiveAt": "2026-02-06",
            "authority": "U.S. Court of Appeals for the Fourth Circuit",
            "basis": "court_ruling",
            "sourceLabel": "Fourth Circuit — National Association of Diversity Officers in Higher Education v. Trump, No. 25-1189 (published opinion, Feb. 6, 2026)",
            "sourceUrl": "https://storage.courtlistener.com/pdf/2026/02/06/natl._assoc._of_diversity_officers_in_higher_edu._v._donald_trump.pdf",
            "caseUrl": "https://www.courtlistener.com/opinion/10785644/natl-assoc-of-diversity-officers-in-higher-edu-v-donald-trump/",
            "note": "BACKFILL — the appeal reached judgment: 'we vacate the district court's order granting plaintiffs' motion for a preliminary injunction, and remand for further proceedings. VACATED AND REMANDED'. The injunction that had reached this order's Certification and Enforcement Threat Provisions no longer exists, so no injunction against this order is in effect. Vacated on appeal is not upheld on the merits, and this row does not say it was."
          },
          {
            "status": "in_force",
            "effectiveAt": "2026-06-30",
            "authority": "U.S. District Court for the District of Maryland (Judge Adam B. Abelson)",
            "basis": "court_ruling",
            "sourceLabel": "D. Md. — National Association of Diversity Officers in Higher Education v. Trump, No. 1:25-cv-00333-ABA, Order of June 30, 2026 dismissing the case (ECF 107)",
            "sourceUrl": "https://storage.courtlistener.com/recap/gov.uscourts.mdd.575287/gov.uscourts.mdd.575287.107.0.pdf",
            "caseUrl": "https://www.courtlistener.com/docket/69607847/national-association-of-diversity-officers-in-higher-education-v-trump/",
            "note": "THE CURRENT STANDING. On remand the plaintiffs filed a notice of voluntary dismissal without prejudice and the court accepted it: 'it is hereby ORDERED that the notice is ACCEPTED. The Clerk is directed to CLOSE this case.' The case is closed and no injunction against this order is in effect. WITHOUT PREJUDICE and by the plaintiffs' own choice — no court held this order lawful, and this row does not say one did."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14178",
        "executiveOrderNumber": 14178,
        "title": "Strengthening American Leadership in Digital Financial Technology",
        "actedAt": "2025-01-23",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/31/2025-02123/strengthening-american-leadership-in-digital-financial-technology",
        "sourceLabel": "Federal Register — Executive Order 14178, 90 FR 8647",
        "frCitation": "90 FR 8647",
        "frDocumentNumber": "2025-02123",
        "publishedAt": "2025-01-31",
        "issues": [
          {
            "issueKey": "crypto_cbdc",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Protected access to public blockchain networks, started work on a federal rulebook for digital assets, and barred agencies from creating or promoting a U.S. central bank digital currency.",
            "rationale": "Directs agencies to protect access to public blockchain networks and to develop a federal regulatory framework for digital assets, and prohibits agencies from establishing, issuing or promoting a United States central bank digital currency."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-31",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14178 document record, 90 FR 8647",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/31/2025-02123/strengthening-american-leadership-in-digital-financial-technology",
            "note": "Issued January 23, 2025 and published January 31, 2025. The register's disposition record shows this order revoking Executive Order 14067 of March 9, 2022, and carries no entry revoking or superseding this order in turn, so it stands as published. This says nothing about any challenge to the order."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14186",
        "executiveOrderNumber": 14186,
        "title": "The Iron Dome for America",
        "actedAt": "2025-01-27",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/03/2025-02182/the-iron-dome-for-america",
        "sourceLabel": "Federal Register — Executive Order 14186, 90 FR 8767",
        "frCitation": "90 FR 8767",
        "frDocumentNumber": "2025-02182",
        "publishedAt": "2025-02-03",
        "issues": [
          {
            "issueKey": "strong_defense",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Ordered the Secretary of Defense to deliver an architecture and build plan for a homeland missile-defense shield covering ballistic, hypersonic and cruise missile attack.",
            "rationale": "Directs the Secretary of Defense to submit an architecture and implementation plan for a next-generation missile defense shield for the United States, including the capability to defeat ballistic, hypersonic and cruise missile attacks."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-27",
            "authority": "President of the United States",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14186 document record, 90 FR 8767",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/03/2025-02182/the-iron-dome-for-america",
            "note": "Published at 90 FR 8767. The disposition record for this document carries one cross-reference, to EO 14369 of December 18, 2025, and that later order's own disposition record revokes EO 14056 rather than this one — so nothing on file revokes or supersedes it. This describes the register only and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14190",
        "executiveOrderNumber": 14190,
        "title": "Ending Radical Indoctrination in K-12 Schooling",
        "actedAt": "2025-01-29",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/03/2025-02232/ending-radical-indoctrination-in-k-12-schooling",
        "sourceLabel": "Federal Register — Executive Order 14190, 90 FR 8853",
        "frCitation": "90 FR 8853",
        "frDocumentNumber": "2025-02232",
        "publishedAt": "2025-02-03",
        "issues": [
          {
            "issueKey": "end_dei",
            "direction": "advances",
            "isPrimary": true,
            "weight": 70,
            "plain": "Ordered a government-wide plan to cut off federal money to K-12 schools that teach what the order calls discriminatory equity ideology — the schools side of this issue, which the federal-workforce orders do not reach.",
            "rationale": "Section 3(a)(i) directs the Secretaries of Education, Defense and Health and Human Services to deliver an \"Ending Indoctrination Strategy\" containing a plan for \"eliminating Federal funding or support for illegal and discriminatory treatment and indoctrination in K-12 schools, including based on gender ideology and discriminatory equity ideology.\" Section 3(b) requires that strategy to inventory every federal funding stream that supports such instruction, in curriculum and in teacher training, and each agency’s process to prevent or rescind those funds. Section 1 grounds the order in Title VI, Title IX, FERPA and the PPRA. Mapped to end_dei because the chip covers government AND schools; this is the only instrument in this record on the schools side."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-03",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14190 document record, 90 FR 8853",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/03/2025-02232/ending-radical-indoctrination-in-k-12-schooling",
            "note": "Signed January 29, 2025 and published February 3, 2025 at 90 FR 8853. The register’s disposition record for this document carries three cross-references — to Executive Order 13958 of November 2, 2020, Executive Order 13985 of January 20, 2021 and Executive Order 14280 of April 23, 2025 — and no entry revoking or superseding it, so it stands as published. This is a statement about the register’s record of presidential action and is not a statement about any challenge to the order."
          }
        ]
      },
      {
        "actionClass": "signed_law",
        "documentId": "Public Law 119-1",
        "measureNumber": "S. 5",
        "congress": 119,
        "chamber": "senate",
        "title": "Laken Riley Act",
        "actedAt": "2025-01-29",
        "term": "47",
        "sourceUrl": "https://www.congress.gov/bill/119th-congress/senate-bill/5",
        "sourceLabel": "Congress.gov — S. 5, 119th Congress",
        "issues": [
          {
            "issueKey": "deportations",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Signed the law requiring federal detention and removal proceedings for unauthorized immigrants arrested for the listed offenses. Detention becomes mandatory rather than a discretionary call.",
            "rationale": "Mandates detention and removal proceedings for covered unauthorized immigrants.",
            "circularWithStance": true,
            "circularNote": "The stance card on this issue names this law as its own evidence — it reads \"signing his first law — the Laken Riley Act (Public Law 119-1)\" and cites the bill page as its source. A card written from this document cannot also be the word this document tests."
          },
          {
            "issueKey": "border_security",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Removes enforcement discretion at the point of arrest, so covered people are held for immigration proceedings instead of released.",
            "counts": "This issue is about control at the border, and the law operates after entry. It is filed here because it closes the discretion that returned covered people to the interior, which is the part of border policy the statute actually changes.",
            "rationale": "Tightens immigration enforcement."
          },
          {
            "issueKey": "tough_on_crime",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "The trigger list is criminal: burglary, theft, larceny, shoplifting, assault of a police officer, or any offense causing death or serious bodily injury.",
            "counts": "The trigger list is what files an immigration statute under crime: burglary, theft, larceny, shoplifting, assault of a police officer, or any offense causing death or serious bodily injury.",
            "rationale": "Triggered by arrest for burglary, theft, larceny, shoplifting, assault of a law enforcement officer, or any crime resulting in death or serious bodily injury."
          },
          {
            "issueKey": "state_standing",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Gives state attorneys general standing to sue the federal government over certain immigration detention and enforcement decisions — a narrow grant inside an immigration law, not a general shift of power.",
            "counts": "State authority to sue the federal government is the subject here, and the grant is narrow: state attorneys general may challenge certain detention and enforcement decisions. It is filed as one provision inside an immigration law, not a general shift of power.",
            "rationale": "Gives state attorneys general standing to sue the federal government over certain immigration-detention and enforcement decisions. Re-keyed from states_federal_power in the August 2026 taxonomy split: a cause of action against the federal government is a different question from whose rule governs a shared subject, and it now has its own key."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-29",
            "authority": "Passed by Congress and signed by the President",
            "basis": "enacted_law_published",
            "sourceLabel": "GovInfo — Public Law 119-1, enrolled text as published by GPO",
            "sourceUrl": "https://www.govinfo.gov/content/pkg/PLAW-119publ1/pdf/PLAW-119publ1.pdf",
            "note": "Enacted and published as Public Law 119-1, approved January 29, 2025. Nothing on file repeals or amends it. This states that the law exists and stands as published; it is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14193",
        "executiveOrderNumber": 14193,
        "title": "Imposing Duties To Address the Flow of Illicit Drugs Across Our Northern Border",
        "actedAt": "2025-02-01",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/07/2025-02406/imposing-duties-to-address-the-flow-of-illicit-drugs-across-our-northern-border",
        "sourceLabel": "Federal Register — Executive Order 14193, 90 FR 9113",
        "frCitation": "90 FR 9113",
        "frDocumentNumber": "2025-02406",
        "publishedAt": "2025-02-07",
        "issues": [
          {
            "issueKey": "tariffs_authority",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 70,
            "plain": "Set the tariff rates himself by executive order under emergency economic powers, rather than under a rate schedule enacted by Congress.",
            "counts": "This issue is about who sets tariff rates, not about whether tariffs are used. Here the rates were fixed by executive order under emergency economic powers, with no rate schedule enacted by Congress behind them.",
            "rationale": "The order is issued \"by the authority vested in me as President by the Constitution and the laws of the United States of America, including the International Emergency Economic Powers Act (50 U.S.C. 1701 et seq.), the National Emergencies Act (50 U.S.C. 1601 et seq.), section 604 of the Trade Act of 1974 (19 U.S.C. 2483), and section 301 of title 3, United States Code,\" and imposes additional ad valorem duties on articles that are products of Canada. Mapped opposes because the chip states the guardrail position — keeping Congress’s constitutional role over tariffs — and setting rates unilaterally under an emergency statute runs against it. The mapping is about WHO SET THE RATE, not about whether the rate was wise."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-07",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14193 document record, 90 FR 9113",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/07/2025-02406/imposing-duties-to-address-the-flow-of-illicit-drugs-across-our-northern-border",
            "note": "Signed February 1, 2025 and published February 7, 2025 at 90 FR 9113. The duties were collected under this order, as amended by Executive Order 14226 of March 2, 2025 and Executive Order 14289 of April 29, 2025, for just over twelve months. That period is a fact about the record and is reported separately from what ended it, which is the row below. This is a statement about the register’s record of presidential action and is not a statement about any challenge to the order."
          },
          {
            "status": "superseded",
            "effectiveAt": "2026-02-20",
            "authority": "President of the United States, by later executive order",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14389, Ending Certain Tariff Actions, 91 FR 9437",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/02/25/2026-03832/ending-certain-tariff-actions",
            "note": "Executive Order 14389, signed February 20, 2026 and published February 25, 2026, provides that the additional ad valorem duties imposed under the International Emergency Economic Powers Act by this order, as amended, \"shall no longer be in effect and, as soon as practicable, shall no longer be collected.\" That order names this one expressly and states that the national emergency declared or described in it, and every other action taken under it, are unaffected — so this row records the end of the duties and not the end of the order. Read from Executive Order 14389 itself; this is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14194",
        "executiveOrderNumber": 14194,
        "title": "Imposing Duties To Address the Situation at Our Southern Border",
        "actedAt": "2025-02-01",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/07/2025-02407/imposing-duties-to-address-the-situation-at-our-southern-border",
        "sourceLabel": "Federal Register — Executive Order 14194, 90 FR 9117",
        "frCitation": "90 FR 9117",
        "frDocumentNumber": "2025-02407",
        "publishedAt": "2025-02-07",
        "issues": [
          {
            "issueKey": "tariffs_authority",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 70,
            "plain": "Set the tariff rates himself by executive order under emergency economic powers, rather than under a rate schedule enacted by Congress.",
            "counts": "The question this issue asks is where tariff-setting power sits. On the southern-border duties it sat inside the executive branch: rates fixed by order under emergency economic powers rather than by statute.",
            "rationale": "Same authority clause and same mechanism as Executive Order 14193, applied to articles that are products of Mexico: additional ad valorem duties imposed under the International Emergency Economic Powers Act and the National Emergencies Act by executive order. Filed as its own row rather than folded into the northern-border order because it is a separate instrument with its own citation and its own amendment history — Executive Order 14227 of March 2, 2025, Executive Order 14289 of April 29, 2025 and Proclamation 10962 of July 30, 2025."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-07",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14194 document record, 90 FR 9117",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/07/2025-02407/imposing-duties-to-address-the-situation-at-our-southern-border",
            "note": "Signed February 1, 2025 and published February 7, 2025 at 90 FR 9117. The duties were collected under this order, as amended, for just over twelve months. That period is a fact about the record and is reported separately from what ended it, which is the row below. This is a statement about the register’s record of presidential action and is not a statement about any challenge to the order."
          },
          {
            "status": "superseded",
            "effectiveAt": "2026-02-20",
            "authority": "President of the United States, by later executive order",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14389, Ending Certain Tariff Actions, 91 FR 9437",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/02/25/2026-03832/ending-certain-tariff-actions",
            "note": "Executive Order 14389, signed February 20, 2026 and published February 25, 2026, provides that the additional ad valorem duties imposed under the International Emergency Economic Powers Act by this order, as amended, \"shall no longer be in effect and, as soon as practicable, shall no longer be collected.\" That order names this one expressly and states that the national emergency declared or described in it, and every other action taken under it, are unaffected — so this row records the end of the duties and not the end of the order. Read from Executive Order 14389 itself; this is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14195",
        "executiveOrderNumber": 14195,
        "title": "Imposing Duties To Address the Synthetic Opioid Supply Chain in the People's Republic of China",
        "actedAt": "2025-02-01",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/07/2025-02408/imposing-duties-to-address-the-synthetic-opioid-supply-chain-in-the-peoples-republic-of-china",
        "sourceLabel": "Federal Register — Executive Order 14195, 90 FR 9121",
        "frCitation": "90 FR 9121",
        "frDocumentNumber": "2025-02408",
        "publishedAt": "2025-02-07",
        "issues": [
          {
            "issueKey": "tariffs_china",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Imposed an extra across-the-board duty on goods from China, using emergency economic powers after finding ordinary tariff authority inadequate.",
            "counts": "This issue asks whether tariffs are actually used against China. The order puts an additional duty on every article that is a product of the PRC, reaching for emergency economic powers after finding ordinary tariff authority inadequate.",
            "rationale": "Imposes an additional ad valorem duty on all articles that are products of the People's Republic of China, invoking section 1702(a)(1)(B) of the International Emergency Economic Powers Act on the finding that other tariff authority was inadequate."
          },
          {
            "issueKey": "immig_fentanyl",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Extends the border emergency to China's failure to stop precursor-chemical suppliers and cartel money laundering, and uses the new duties as the lever against that supply chain.",
            "counts": "Fentanyl is the order's stated reason for the duty. It names precursor-chemical suppliers and cartel money laundering as the target and uses the tariff as the lever against that supply chain, which is what files a trade instrument here.",
            "rationale": "Expands the national emergency declared in Proclamation 10886 to cover the failure of the PRC government to intercept chemical precursor suppliers, money launderers and transnational criminal organisations, and imposes the duties as the measure against that supply chain."
          },
          {
            "issueKey": "tariffs_authority",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 65,
            "plain": "Set the China duty rate himself by executive order under emergency economic powers, rather than under a rate schedule enacted by Congress.",
            "counts": "Filed here for the same reason as the two same-day border orders: the China rate was fixed by executive order under emergency economic powers rather than under a rate schedule enacted by Congress.",
            "rationale": "The order is issued under the International Emergency Economic Powers Act and the National Emergencies Act and imposes an additional ad valorem duty on articles that are products of the PRC, with section 3 reserving to the President the determination whether the PRC has taken adequate steps. Mapped opposes on the guardrail chip, on the same ground as Executive Orders 14193, 14194, 14245 and 14257: the mapping is about who set the rate, not about whether the rate was wise. Added in wave 11; this document was already in the record for its tariffs_china and immig_fentanyl mappings, and leaving the authority question off it while filing three sibling orders for exactly that question would have been selection."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-07",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14195 document record, 90 FR 9121",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/07/2025-02408/imposing-duties-to-address-the-synthetic-opioid-supply-chain-in-the-peoples-republic-of-china",
            "note": "Issued February 1, 2025 and published February 7, 2025. The duties were collected under this order, as amended by Executive Order 14228 of March 3, 2025, for just over twelve months. That period is a fact about the record and is reported separately from what ended it, which is the row below. This is not a statement about any challenge to it."
          },
          {
            "status": "superseded",
            "effectiveAt": "2026-02-20",
            "authority": "President of the United States, by later executive order",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14389, Ending Certain Tariff Actions, 91 FR 9437",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/02/25/2026-03832/ending-certain-tariff-actions",
            "note": "Executive Order 14389, signed February 20, 2026 and published February 25, 2026, provides that the additional ad valorem duties imposed under the International Emergency Economic Powers Act by this order, as amended, \"shall no longer be in effect and, as soon as practicable, shall no longer be collected.\" That order names this one expressly and states that the national emergency and every other action taken under it are unaffected, so this row records the end of the duties and not the end of the order. Read from Executive Order 14389 itself; this is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Proclamation 10896",
        "title": "Adjusting Imports of Steel Into the United States",
        "actedAt": "2025-02-10",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/18/2025-02833/adjusting-imports-of-steel-into-the-united-states",
        "sourceLabel": "Federal Register — Proclamation 10896, 90 FR 9817",
        "frCitation": "90 FR 9817",
        "frDocumentNumber": "2025-02833",
        "publishedAt": "2025-02-18",
        "issues": [
          {
            "issueKey": "tariffs_growth",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Terminated every country arrangement, exemption and quota that had displaced the steel tariff — Canada, Mexico, the EU, Japan, the UK, Brazil and others — restoring the duty across steel imports.",
            "counts": "Steel is the domestic industry this tariff was built to protect. Ending every country arrangement, exemption and quota puts the duty back across the whole steel import base, which is the protection this issue measures.",
            "rationale": "Terminates every country arrangement, exemption and quota that had displaced the section 232 steel tariff — for South Korea, Argentina, Australia, Brazil, Canada, Mexico, the European Union, Japan, the United Kingdom and Ukraine — effective March 12, 2025, restoring the ad valorem duty across steel imports."
          },
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Uses a duty on one industrial input to rebuild domestic steel capacity, and closes the side doors named partners had been shipping through.",
            "counts": "Trade posture is the second reading of a steel action. Ending the country arrangements, exemptions and quotas is aimed at the shape of import flows as a whole, not only at the one industry the duty was built to protect.",
            "rationale": "Uses import duties on a single industrial input as the instrument for rebuilding domestic steel capacity, and removes the alternative arrangements that had let named partners ship outside the duty."
          },
          {
            "issueKey": "tariffs_prices",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 60,
            "plain": "Restores the duty across the steel import base with no offsetting relief for the American manufacturers and builders who buy steel.",
            "counts": "Steel is an input, not a shelf good: the duty is paid by the American manufacturers and builders who buy it. This proclamation restores it across the import base with nothing offsetting it for them, and that downstream cost is what this issue tracks.",
            "rationale": "Restores the duty across the steel import base with no offsetting relief for downstream purchasers."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-18",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Proclamation 10896 document record, 90 FR 9817",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/18/2025-02833/adjusting-imports-of-steel-into-the-united-states",
            "note": "The register's disposition record for this proclamation carries no revoking or superseding entry, so it stands as published. It is not among the documents whose duties Executive Order 14389 of February 20, 2026 ended: that order reaches only the additional ad valorem duties imposed under the International Emergency Economic Powers Act, and this proclamation was issued under section 232 of the Trade Expansion Act of 1962. This is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14212",
        "executiveOrderNumber": 14212,
        "title": "Establishing the President's Make America Healthy Again Commission",
        "actedAt": "2025-02-13",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/19/2025-02871/establishing-the-presidents-make-america-healthy-again-commission",
        "sourceLabel": "Federal Register — Executive Order 14212, 90 FR 9833",
        "frCitation": "90 FR 9833",
        "frDocumentNumber": "2025-02871",
        "publishedAt": "2025-02-19",
        "issues": [
          {
            "issueKey": "healthcare",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Created the Make America Healthy Again Commission under the HHS Secretary and gave it 100 days to report on childhood chronic disease and its causes. It is a study-and-report body; it changes no coverage or payment rule by itself.",
            "rationale": "Establishes the President's Make America Healthy Again Commission, chaired by the Secretary of Health and Human Services, and directs it to study the childhood chronic disease crisis and its contributing causes and to submit the Make Our Children Healthy Again Assessment to the President within 100 days. Section 2 sets the policy that agencies addressing health or healthcare focus on reversing chronic disease and ensure the availability of expanded treatment options."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-19",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14212 document record, 90 FR 9833",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/19/2025-02871/establishing-the-presidents-make-america-healthy-again-commission",
            "note": "The register's disposition record for this order carries two forward cross-references — Executive Order 14355 of September 30, 2025 and Executive Order 14414 of June 25, 2026 — and neither revokes or supersedes it; both were read and are later health and agriculture orders that cite the Commission rather than end it. So the order stands as published. This is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14221",
        "executiveOrderNumber": 14221,
        "title": "Making America Healthy Again by Empowering Patients With Clear, Accurate, and Actionable Healthcare Pricing Information",
        "actedAt": "2025-02-25",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/28/2025-03440/making-america-healthy-again-by-empowering-patients-with-clear-accurate-and-actionable-healthcare",
        "sourceLabel": "Federal Register — Executive Order 14221, 90 FR 11005",
        "frCitation": "90 FR 11005",
        "frDocumentNumber": "2025-03440",
        "publishedAt": "2025-02-28",
        "issues": [
          {
            "issueKey": "healthcare_costs",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Directed Treasury, Labor and HHS to enforce hospital and health-plan price disclosure, require actual prices instead of estimates, and standardize the data so patients can compare across providers.",
            "rationale": "Directs the Departments of the Treasury, Labor and Health and Human Services to enforce the hospital and health-plan price-disclosure requirements, to require disclosure of actual prices rather than estimates, and to standardize pricing data so it can be compared across providers."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-28",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14221 document record, 90 FR 11005",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/28/2025-03440/making-america-healthy-again-by-empowering-patients-with-clear-accurate-and-actionable-healthcare",
            "note": "Issued February 25, 2025 and published February 28, 2025. The register's disposition record carries a single cross-reference to Executive Order 14158 and no revocation or supersession entry, so it stands as published. This says nothing about any challenge to the order."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14222",
        "executiveOrderNumber": 14222,
        "title": "Implementing the President's \"Department of Government Efficiency\" Cost Efficiency Initiative",
        "actedAt": "2025-02-26",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/03/2025-03527/implementing-the-presidents-department-of-government-efficiency-cost-efficiency-initiative",
        "sourceLabel": "Federal Register — Executive Order 14222, 90 FR 11095",
        "frCitation": "90 FR 11095",
        "frDocumentNumber": "2025-03527",
        "publishedAt": "2025-03-03",
        "issues": [
          {
            "issueKey": "cut_spending",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Ordered agencies to route contract, grant and loan payments through a centralized review with the DOGE team lead before the money goes out the door.",
            "counts": "Spending leaves the government as contracts, grants and loans. This order puts a centralized review between an agency and those payments, before the money goes out.",
            "rationale": "Section 1 commences what the order calls a transformation in federal spending on contracts, grants and loans, and directs agency heads to build a centralised review of covered payments with the DOGE team lead before they are made."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-26",
            "authority": "President of the United States",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14222 document record, 90 FR 11095",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/03/2025-03527/implementing-the-presidents-department-of-government-efficiency-cost-efficiency-initiative",
            "note": "Published at 90 FR 11095. The disposition record for this document carries a single cross-reference to EO 14158 and no entry revoking or superseding it, so it stands as published by later presidential action. This describes the order's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14228",
        "executiveOrderNumber": 14228,
        "title": "Further Amendment to Duties Addressing the Synthetic Opioid Supply Chain in the People’s Republic of China",
        "actedAt": "2025-03-03",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/07/2025-03775/further-amendment-to-duties-addressing-the-synthetic-opioid-supply-chain-in-the-peoples-republic-of",
        "sourceLabel": "Federal Register — Executive Order 14228, 90 FR 11463",
        "frCitation": "90 FR 11463",
        "frDocumentNumber": "2025-03775",
        "publishedAt": "2025-03-07",
        "issues": [
          {
            "issueKey": "tariffs_china",
            "direction": "advances",
            "isPrimary": true,
            "weight": 70,
            "plain": "Doubled the China tariff he had imposed five weeks earlier, from 10 percent to 20 percent, on the finding that Beijing had not moved against the fentanyl trade.",
            "counts": "The issue measures tariff pressure on China, and this order raises it — doubling the rate on PRC goods on a finding that Beijing had not acted against the illicit drug trade.",
            "rationale": "Section 1 states the determination \"that the PRC has not taken adequate steps to alleviate the illicit drug crisis through cooperative enforcement actions, and that the crisis described in Executive Order 14195 has not abated.\" Section 2 amends section 2(a) of Executive Order 14195 \"by striking the words ``10 percent’’ and inserting in lieu thereof the words ``20 percent’’.\" Filed as its own row because it is a separate instrument with its own citation; the order it amends is already in this record and carries its own mapping."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-07",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14228 document record, 90 FR 11463",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/07/2025-03775/further-amendment-to-duties-addressing-the-synthetic-opioid-supply-chain-in-the-peoples-republic-of",
            "note": "Signed March 3, 2025 and published March 7, 2025 at 90 FR 11463. The register’s disposition record for this document carries cross-references to Executive Order 14200 of February 5, 2025 and Executive Order 14256 of April 2, 2025, and an \"Amends\" entry for Executive Order 14195 of February 1, 2025, and no entry revoking or superseding it, so it stands as published. Read the limit of that carefully: the duties this order raised were themselves ended on February 20, 2026 by Executive Order 14389, which names \"Executive Order 14195, as amended\" — that supersession is recorded on the Executive Order 14195 row, and this row does not assert a disposition the register does not show for it. This is not a statement about any challenge to the order."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14233",
        "executiveOrderNumber": 14233,
        "title": "Establishment of the Strategic Bitcoin Reserve and United States Digital Asset Stockpile",
        "actedAt": "2025-03-06",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/11/2025-03992/establishment-of-the-strategic-bitcoin-reserve-and-united-states-digital-asset-stockpile",
        "sourceLabel": "Federal Register — Executive Order 14233, 90 FR 11789",
        "frCitation": "90 FR 11789",
        "frDocumentNumber": "2025-03992",
        "publishedAt": "2025-03-11",
        "issues": [
          {
            "issueKey": "crypto_cbdc",
            "direction": "advances",
            "isPrimary": true,
            "weight": 60,
            "plain": "Set up a Strategic Bitcoin Reserve and a digital-asset stockpile under Treasury custody, with rules for accounting and disposal. It governs what the government already holds rather than the rules the asset class trades under, which is why it sits below the orders that do.",
            "rationale": "Establishes a federal framework for digital assets already held by the government — a Strategic Bitcoin Reserve and a United States Digital Asset Stockpile under Treasury custody — and sets rules for how those holdings are accounted for and disposed of. Weighted below the two orders that regulate the asset class itself, because custody policy for government holdings answers only part of what this issue asks."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-11",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14233 document record, 90 FR 11789",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/11/2025-03992/establishment-of-the-strategic-bitcoin-reserve-and-united-states-digital-asset-stockpile",
            "note": "Issued March 6, 2025 and published March 11, 2025. The register's disposition record for this order is empty — no revocation, supersession or cross-reference entry of any kind — so it stands as published by later presidential action. This says nothing about any challenge to the order."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14245",
        "executiveOrderNumber": 14245,
        "title": "Imposing Tariffs on Countries Importing Venezuelan Oil",
        "actedAt": "2025-03-24",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/27/2025-05440/imposing-tariffs-on-countries-importing-venezuelan-oil",
        "sourceLabel": "Federal Register — Executive Order 14245, 90 FR 13829",
        "frCitation": "90 FR 13829",
        "frDocumentNumber": "2025-05440",
        "publishedAt": "2025-03-27",
        "issues": [
          {
            "issueKey": "tariffs_authority",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 70,
            "plain": "Claimed the power to tariff any country that buys Venezuelan oil, at a rate and against a target chosen by the executive branch alone.",
            "counts": "The claim made in this order is the reason it is filed here: a power to tariff any country that buys Venezuelan oil, at a rate and against a target chosen inside the executive branch alone.",
            "rationale": "Issued under the International Emergency Economic Powers Act and the National Emergencies Act, the order authorizes a 25 percent ad valorem duty on goods from any country determined to import Venezuelan oil, directly or indirectly, with the determination left to the Secretary of State in consultation with named officials. Mapped opposes on the same ground as the other two duty orders in this wave: the chip is about who sets tariffs, and this instrument places both the rate and the choice of target inside the executive branch."
          },
          {
            "issueKey": "venezuela_policy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 65,
            "plain": "Authorized a 25 percent duty on goods from any country found to import Venezuelan oil, directly or indirectly.",
            "counts": "Venezuela is the order’s own subject: its one tool is aimed at the countries that buy Venezuela’s oil.",
            "rationale": "Venezuela is the order’s own subject: issued under the International Emergency Economic Powers Act and the National Emergencies Act, it authorizes a 25 percent ad valorem duty on goods from any country determined to import Venezuelan oil, directly or indirectly, with the determination left to the Secretary of State. Filed alongside the Tariffs & Trade Authority row, not in place of it. The key names a country, so no side is read on it; the direction field records the order’s own action."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-27",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14245 document record, 90 FR 13829",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/27/2025-05440/imposing-tariffs-on-countries-importing-venezuelan-oil",
            "note": "Signed March 24, 2025 and published March 27, 2025 at 90 FR 13829. That the order stood is a fact about the record and is reported separately from what ended it, which is the row below. This is a statement about the register’s record of presidential action and is not a statement about any challenge to the order."
          },
          {
            "status": "superseded",
            "effectiveAt": "2026-02-20",
            "authority": "President of the United States, by later executive order",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14389, Ending Certain Tariff Actions, 91 FR 9437",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/02/25/2026-03832/ending-certain-tariff-actions",
            "note": "Executive Order 14389, signed February 20, 2026 and published February 25, 2026, provides that the additional ad valorem duties imposed under the International Emergency Economic Powers Act by this order, as amended, \"shall no longer be in effect and, as soon as practicable, shall no longer be collected.\" That order names this one expressly and states that the national emergency declared or described in it, and every other action taken under it, are unaffected — so this row records the end of the duties and not the end of the order. Read from Executive Order 14389 itself; this is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14248",
        "executiveOrderNumber": 14248,
        "title": "Preserving and Protecting the Integrity of American Elections",
        "actedAt": "2025-03-25",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/28/2025-05523/preserving-and-protecting-the-integrity-of-american-elections",
        "sourceLabel": "Federal Register — Executive Order 14248, 90 FR 14005",
        "frCitation": "90 FR 14005",
        "frDocumentNumber": "2025-05523",
        "publishedAt": "2025-03-28",
        "issues": [
          {
            "issueKey": "voter_id",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Directed the Election Assistance Commission to require documentary proof of U.S. citizenship on the federal voter-registration form.",
            "rationale": "Section 2(a) directs the Election Assistance Commission to require documentary proof of United States citizenship on the federal voter-registration form."
          },
          {
            "issueKey": "election_integrity",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Directs federal agencies to share data to identify ineligible registrants and to enforce ballot-receipt deadlines against states that count late-arriving ballots.",
            "counts": "Voter identification is this order's primary file; this issue covers the administration of elections around it. The pieces that land here are federal data-sharing aimed at identifying ineligible registrants and enforcement of ballot-receipt deadlines against states.",
            "rationale": "Directs federal agencies to share data to identify ineligible registrants and directs enforcement of ballot-receipt deadlines against States that count late-arriving ballots."
          },
          {
            "issueKey": "states_federal_power",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 55,
            "plain": "Directed the federal government into the running of elections that the Constitution leaves to the states — setting a ballot-receipt rule and conditioning federal election funding on state compliance.",
            "counts": "Running elections is the textbook case of a power left to the states. This order directs it from Washington — a ballot-receipt rule enforced against states, and federal election money conditioned on adopting a registration form the order rewrote.",
            "rationale": "The order directs the Election Assistance Commission to condition federal funds on state adoption of the national mail voter registration form as amended by the order, and directs the Attorney General to enforce against states that count absentee or mail ballots received after election day. Mapped opposes on the chip \"keep decisions with the states unless there’s a clear national reason for Washington to override them,\" which the order overrides by directing state election administration from Washington. Note the standing rows already on this document: a federal court has permanently enjoined parts of it. This mapping records what the order directed, and the standing rows record what survived."
          }
        ],
        "status": [
          {
            "status": "partly_blocked",
            "effectiveAt": "2025-04-24",
            "authority": "U.S. District Court for the District of Columbia (Judge Colleen Kollar-Kotelly)",
            "basis": "court_ruling",
            "sourceLabel": "D.D.C. — LULAC v. Executive Office of the President, Nos. 25-0946 / 25-0952 / 25-0955 (CKK), Memorandum Opinion of Apr. 24, 2025",
            "sourceUrl": "https://storage.courtlistener.com/pdf/2025/04/24/league_of_united_latin_american_citizens_v._executive_office_of_the.pdf",
            "caseUrl": "https://www.courtlistener.com/opinion/10384437/league-of-united-latin-american-citizens-v-executive-office-of-the/",
            "note": "Sections 2(a) and 2(d) PRELIMINARILY ENJOINED; the motions were DENIED as to Sections 2(b), 7(a) and 7(b), which were left free to operate. Read from the court's own opinion, whose disposition names each section separately."
          },
          {
            "status": "partly_blocked",
            "effectiveAt": "2025-10-31",
            "authority": "U.S. District Court for the District of Columbia (Judge Colleen Kollar-Kotelly)",
            "basis": "court_ruling",
            "sourceLabel": "D.D.C. — LULAC v. Executive Office of the President, Nos. 25-0946 / 25-0952 / 25-0955 (CKK), Memorandum Opinion of Oct. 31, 2025",
            "sourceUrl": "https://storage.courtlistener.com/pdf/2025/10/31/league_of_united_latin_american_citizens_v._executive_office_of_the.pdf",
            "caseUrl": "https://www.courtlistener.com/opinion/10715616/league-of-united-latin-american-citizens-v-executive-office-of-the/",
            "note": "Escalation, not resolution: on partial summary judgment the court PERMANENTLY ENJOINED implementation of Section 2(a) and entered a final, appealable judgment on those separation-of-powers claims. Certain Administrative Procedure Act claims were dismissed without prejudice for want of final agency action. The rest of the order was not enjoined, so the standing stays 'partly blocked'."
          },
          {
            "status": "partly_blocked",
            "effectiveAt": "2026-01-30",
            "authority": "U.S. District Court for the District of Columbia (Judge Colleen Kollar-Kotelly)",
            "basis": "court_ruling",
            "sourceLabel": "D.D.C. — LULAC v. Executive Office of the President, Nos. 25-0946 / 25-0952 / 25-0955 (CKK), Memorandum Opinion of Jan. 30, 2026",
            "sourceUrl": "https://storage.courtlistener.com/pdf/2026/01/30/league_of_united_latin_american_citizens_v._executive_office_of_the.pdf",
            "caseUrl": "https://www.courtlistener.com/opinion/10782009/league-of-united-latin-american-citizens-v-executive-office-of-the/",
            "note": "The current standing. The court DECLARED that Sections 2(d) and 3(d) cannot lawfully be implemented and PERMANENTLY ENJOINED them; dismissed the claims directed at Sections 4(a), 7(a) and 7(b) for want of standing or final agency action; and left claims touching Sections 2(b) and 3(a) for further proceedings, subject to strict Privacy Act compliance. Parts of the order are permanently enjoined and parts are still operative — which is what 'partly blocked' means, and why one word for the whole order would be false either way."
          },
          {
            "status": "partly_blocked",
            "effectiveAt": "2026-03-31",
            "authority": "U.S. District Court for the District of Columbia (Judge Colleen Kollar-Kotelly)",
            "basis": "court_ruling",
            "sourceLabel": "D.D.C. — LULAC v. Executive Office of the President, Nos. 25-0946 / 25-0952 / 25-0955 (CKK), Final Judgment of Mar. 31, 2026 (ECF 256)",
            "sourceUrl": "https://storage.courtlistener.com/recap/gov.uscourts.dcd.279032/gov.uscourts.dcd.279032.256.0.pdf",
            "note": "THE CURRENT STANDING, and the row that closes the January 30, 2026 row's “left for further proceedings” clause — which is why it was written: that clause had gone stale and a reader was being told the case was still open on those sections when it is not. The parties told the court they no longer wished to litigate the remaining issues, and judgment was entered under Rule 58(d). Its own terms: Sections 2(d) and 3(d) are DECLARED to violate the separation of powers and the named agencies are PERMANENTLY ENJOINED from taking any action to implement or give effect to either; the earlier permanent injunction against Section 2(a) is restated and is already on appeal; in implementing Sections 2(b) and 3(a) the named agencies are DECLARED bound by the Privacy Act, including its requirement of at least thirty days' notice and opportunity for comment for a new or intended routine use; and judgment is entered FOR the defendants on everything else, with the challenges to Sections 4(a), 7(a) and 7(b) and the Administrative Procedure Act claims dismissed without prejudice. THE TOKEN DOES NOT MOVE, and that is the finding rather than a failure to look: parts of this order are permanently enjoined and parts are operative, which is what 'partly blocked' means. What changed is that the disposition is final rather than interim. The court retains jurisdiction to enforce the judgment, and notices of appeal were entered the same day and again on May 28, 2026; an appellate ruling would arrive as a further row rather than as an edit to this one."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14257",
        "executiveOrderNumber": 14257,
        "title": "Regulating Imports With a Reciprocal Tariff To Rectify Trade Practices That Contribute to Large and Persistent Annual United States Goods Trade Deficits",
        "actedAt": "2025-04-02",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/07/2025-06063/regulating-imports-with-a-reciprocal-tariff-to-rectify-trade-practices-that-contribute-to-large-and",
        "sourceLabel": "Federal Register — Executive Order 14257, 90 FR 15041",
        "frCitation": "90 FR 15041",
        "frDocumentNumber": "2025-06063",
        "publishedAt": "2025-04-07",
        "issues": [
          {
            "issueKey": "tariffs_growth",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Imposed a baseline duty on imports from nearly every trading partner plus higher country-specific rates, on the finding that persistent goods deficits hollowed out domestic manufacturing.",
            "counts": "This issue asks whether tariffs are put to work rebuilding domestic manufacturing, and that is the order's own stated ground: persistent goods trade deficits had hollowed out the manufacturing base.",
            "rationale": "Imposes a baseline ad valorem duty on imports from nearly all trading partners plus higher country-specific rates, on the stated ground that persistent goods trade deficits have hollowed out the domestic manufacturing base."
          },
          {
            "issueKey": "tariffs_authority",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 75,
            "plain": "Sets the rates by executive order under emergency economic powers rather than under a rate schedule enacted by Congress.",
            "counts": "The reciprocal-tariff program is filed here on its authority rather than its rates. They were set by executive order under emergency economic powers, not under a rate schedule enacted by Congress.",
            "rationale": "Sets tariff rates by executive order under the International Emergency Economic Powers Act rather than under a rate schedule enacted by Congress."
          },
          {
            "issueKey": "tariffs_prices",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 70,
            "plain": "The duties reach nearly the whole import base and the order pairs them with no offsetting relief for household purchasers.",
            "counts": "This issue asks who pays for a tariff. The duties reach nearly the entire import base and the order carries no offsetting measure for household purchasers, so the charge lands on the buyer.",
            "rationale": "The duties apply across nearly the whole import base and the order pairs them with no offsetting relief for household purchasers."
          },
          {
            "issueKey": "tariffs_china",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Assigns China one of the higher country-specific rates in the annexed schedule, on the stated ground of non-reciprocal trade practices.",
            "counts": "The reciprocal tariff is a global instrument, and its China reading is one of the six issues it is judged on: the annexed schedule assigns the PRC one of the higher country-specific rates rather than the baseline.",
            "rationale": "Assigns China one of the higher country-specific rates in the annexed schedule, on the stated ground of non-reciprocal trade practices."
          },
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Uses import duties as the instrument for reshoring manufacturing and rebuilding supply chains.",
            "counts": "This issue is about the trade balance and where goods are made. The order treats import duties as the instrument for reshoring manufacturing and rebuilding supply chains, which is the aim it is filed under here.",
            "rationale": "Uses import duties as the instrument for reshoring domestic manufacturing and rebuilding supply chains."
          },
          {
            "issueKey": "cost_living",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 65,
            "plain": "The duty reaches articles from nearly every trading partner and the order pairs it with no offsetting relief, so the charge lands on imported consumer goods — one of the four costs the day-one affordability directive named.",
            "counts": "The affordability directive on file named consumer goods as one of four costs to bring down. This order puts a duty on articles from nearly every trading partner with nothing offsetting it for households, which reaches that category directly.",
            "rationale": "The stated position on this chip is the day-one directive telling every agency to pursue emergency measures lowering the cost of housing, health care, energy and consumer goods. This order runs the other way on the last of those: it imposes an additional ad valorem duty on articles from nearly every trading partner, with higher country-specific rates in its annex, and it contains no offsetting measure for household purchasers. Added in wave 12 as a secondary mapping at reduced weight because the order is a trade instrument whose stated subject is the goods trade deficit rather than consumer prices; the tariffs_prices mapping already on this row carries the narrow reading about tariffs and prices, and this one carries the separate tension with the affordability directive. Note the struck_down standing row already on this document: this mapping records what the order imposed, and the standing rows record what survived."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-07",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14257 document record, 90 FR 15041",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/07/2025-06063/regulating-imports-with-a-reciprocal-tariff-to-rectify-trade-practices-that-contribute-to-large-and",
            "note": "Issued April 2, 2025 and published April 7, 2025. The register's disposition record for this order carries cross-references to a long series of later tariff actions but no entry revoking or superseding it, so it stood as published by later presidential action. This is not a statement about any challenge to it — the standing below is."
          },
          {
            "status": "struck_down",
            "effectiveAt": "2026-02-20",
            "authority": "Supreme Court of the United States (opinion of the Court delivered by the Chief Justice)",
            "basis": "court_ruling",
            "sourceLabel": "U.S. Supreme Court — Learning Resources, Inc. v. Trump, No. 24-1287, slip opinion of Feb. 20, 2026",
            "sourceUrl": "https://www.supremecourt.gov/opinions/25pdf/24-1287_4gcj.pdf",
            "note": "Held: the International Emergency Economic Powers Act does not authorize the President to impose tariffs. The opinion names this order among the challenged actions by number and citation. The Court affirmed the judgment of the Federal Circuit in No. 25-250, which had concluded that IEEPA's grant of authority to regulate importation did not authorize the challenged duties, and vacated the judgment in No. 24-1287 with instructions to dismiss for want of jurisdiction. Read from the Court's own syllabus holding and judgment paragraph. The Court decided nothing about refunds of duties already collected, and this row asserts nothing about them."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14261",
        "executiveOrderNumber": 14261,
        "title": "Reinvigorating America's Beautiful Clean Coal Industry and Amending Executive Order 14241",
        "actedAt": "2025-04-08",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/14/2025-06380/reinvigorating-americas-beautiful-clean-coal-industry-and-amending-executive-order-14241",
        "sourceLabel": "Federal Register — Executive Order 14261, 90 FR 15517",
        "frCitation": "90 FR 15517",
        "frDocumentNumber": "2025-06380",
        "publishedAt": "2025-04-14",
        "issues": [
          {
            "issueKey": "energy_production",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Designated coal as a mineral under the critical-minerals order so coal projects receive its expedited treatment, with raising domestic production as the stated purpose.",
            "rationale": "Section 1 states that increasing domestic energy production including coal is the purpose of the order, and section 3 designates coal as a mineral under EO 14241 so that it receives that order's expedited treatment."
          },
          {
            "issueKey": "lands_energy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Directs Interior, Agriculture and Energy to report on coal resources on federal lands and on the obstacles to leasing and mining them.",
            "counts": "Coal production is the order's subject; this issue is about the federal estate. The link is the reporting directive to Interior, Agriculture and Energy on coal resources on federal lands and the obstacles to leasing and mining them.",
            "rationale": "Section 4 directs the Secretaries of the Interior, Agriculture and Energy to report on coal resources and reserves on federal lands and on obstacles to leasing and mining them."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-08",
            "authority": "President of the United States",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14261 document record, 90 FR 15517",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/14/2025-06380/reinvigorating-americas-beautiful-clean-coal-industry-and-amending-executive-order-14241",
            "note": "Published at 90 FR 15517. The disposition record for this document shows that it amends EO 14241 and cross-references EO 14386 of February 11, 2026; that later order's own disposition record cross-references this one without revoking it, so nothing on file revokes or supersedes it. This is a reading of the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14273",
        "executiveOrderNumber": 14273,
        "title": "Lowering Drug Prices by Once Again Putting Americans First",
        "actedAt": "2025-04-15",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/18/2025-06837/lowering-drug-prices-by-once-again-putting-americans-first",
        "sourceLabel": "Federal Register — Executive Order 14273, 90 FR 16441",
        "frCitation": "90 FR 16441",
        "frDocumentNumber": "2025-06837",
        "publishedAt": "2025-04-18",
        "issues": [
          {
            "issueKey": "health_drug_prices",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Directed HHS to improve Medicare drug-price negotiation, align payment more closely with what medicines cost to acquire, and pursue lower prices at the pharmacy counter.",
            "rationale": "Directs the Secretary of Health and Human Services to improve the Medicare drug-price negotiation program, to align payment for prescription medicines more closely with acquisition cost, and to pursue measures aimed at lowering what patients pay at the pharmacy counter."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-18",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14273 document record, 90 FR 16441",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/18/2025-06837/lowering-drug-prices-by-once-again-putting-americans-first",
            "note": "Issued April 15, 2025 and published April 18, 2025. The register's disposition record for this order carries a single cross-reference to Executive Order 14297 and no revocation or supersession entry, so it stands as published. A cross-reference is not a repeal. This says nothing about any challenge to the order."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14281",
        "executiveOrderNumber": 14281,
        "title": "Restoring Equality of Opportunity and Meritocracy",
        "actedAt": "2025-04-23",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/28/2025-07378/restoring-equality-of-opportunity-and-meritocracy",
        "sourceLabel": "Federal Register — Executive Order 14281, 90 FR 17537",
        "frCitation": "90 FR 17537",
        "frDocumentNumber": "2025-07378",
        "publishedAt": "2025-04-28",
        "issues": [
          {
            "issueKey": "end_dei",
            "direction": "advances",
            "isPrimary": true,
            "weight": 75,
            "plain": "Told every federal agency to stop enforcing disparate-impact discrimination law and told the Attorney General to start repealing the rules that carry it — the legal theory that treats unequal outcomes as evidence of discrimination.",
            "rationale": "Section 1 states that the principle of equal treatment \"guarantees equality of opportunity, not equal outcomes\" and \"encourages meritocracy and a colorblind society, not race- or sex-based favoritism,\" and identifies disparate-impact liability as the movement’s \"key tool.\" Section 4 directs that \"all agencies shall deprioritize enforcement of all statutes and regulations to the extent they include disparate-impact liability,\" naming 42 U.S.C. 2000e-2 and three Justice Department regulations. Section 5(a) directs the Attorney General, under the delegation in Executive Order 12250, to \"initiate appropriate action to repeal or amend the implementing regulations for Title VI of the Civil Rights Act of 1964 for all agencies to the extent they contemplate disparate-impact liability.\" Mapped to end_dei on the \"in favor of merit\" limb of the chip."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-28",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14281 document record, 90 FR 17537",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/28/2025-07378/restoring-equality-of-opportunity-and-meritocracy",
            "note": "Signed April 23, 2025 and published April 28, 2025 at 90 FR 17537. The register’s disposition record for this document carries a single cross-reference, back to Executive Order 12250 of November 2, 1980, and no entry revoking or superseding it, so it stands as published. This is a statement about the register’s record of presidential action and is not a statement about any challenge to the order."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14293",
        "executiveOrderNumber": 14293,
        "title": "Regulatory Relief To Promote Domestic Production of Critical Medicines",
        "actedAt": "2025-05-05",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/05/08/2025-08267/regulatory-relief-to-promote-domestic-production-of-critical-medicines",
        "sourceLabel": "Federal Register — Executive Order 14293, 90 FR 19615",
        "frCitation": "90 FR 19615",
        "frDocumentNumber": "2025-08267",
        "publishedAt": "2025-05-08",
        "issues": [
          {
            "issueKey": "healthcare",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Gave the FDA 180 days to eliminate duplicative rules on domestic drug manufacturing and to make review of new and expanded plants faster and more predictable.",
            "rationale": "Directs the Commissioner of Food and Drugs, within 180 days, to review and eliminate duplicative or unnecessary regulations and guidance governing domestic pharmaceutical manufacturing, and to improve the timeliness and predictability of agency review of new and expanded manufacturing capacity."
          },
          {
            "issueKey": "health_drug_prices",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Treats the manufacturing rules it removes as obstacles to an affordable drug supply chain; any price effect is indirect, through supply.",
            "counts": "This issue is about what medicines cost. The order reaches it only through supply, treating the manufacturing rules it removes as obstacles to a domestic production base, so it is filed here as an indirect route aimed at price rather than one that sets a price.",
            "rationale": "Sets as policy the restoration of a domestic pharmaceutical manufacturing base on the stated ground that the barriers it removes stand in the way of an affordable pharmaceutical supply chain for American patients."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-05-08",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14293 document record, 90 FR 19615",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/05/08/2025-08267/regulatory-relief-to-promote-domestic-production-of-critical-medicines",
            "note": "The register's disposition record for this order carries one cross-reference, back to Executive Order 13944 of August 6, 2020, which the order itself cites as the first-term predecessor it builds on. There is no entry revoking or superseding it, so it stands as published. This is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14297",
        "executiveOrderNumber": 14297,
        "title": "Delivering Most-Favored-Nation Prescription Drug Pricing to American Patients",
        "actedAt": "2025-05-12",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/05/15/2025-08876/delivering-most-favored-nation-prescription-drug-pricing-to-american-patients",
        "sourceLabel": "Federal Register — Executive Order 14297, 90 FR 20749",
        "frCitation": "90 FR 20749",
        "frDocumentNumber": "2025-08876",
        "publishedAt": "2025-05-15",
        "issues": [
          {
            "issueKey": "health_drug_prices",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed HHS to set U.S. price targets benchmarked to the lower prices comparably developed nations pay, and to open a direct-to-patient channel selling at those prices.",
            "rationale": "Directs the Secretary of Health and Human Services to set price targets for prescription medicines benchmarked to the lower prices paid by comparably developed nations, and to open a direct-to-patient purchasing channel at those prices.",
            "circularWithStance": true,
            "circularNote": "This order IS the stance card's source: the card's own citation is the presidential-actions page for this document, and its text restates the order's two operative directives. No identifier matches mechanically because the card writes the benchmark policy in prose while the row carries the order's formal title, so the declared flag is what holds the pair."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-05-15",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14297 document record, 90 FR 20749",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/05/15/2025-08876/delivering-most-favored-nation-prescription-drug-pricing-to-american-patients",
            "note": "Issued May 12, 2025 and published May 15, 2025. The register's disposition record carries a single cross-reference to Executive Order 14273 and no revocation or supersession entry, so it stands as published. This says nothing about any challenge to the order."
          }
        ]
      },
      {
        "actionClass": "signed_law",
        "documentId": "Public Law 119-21",
        "measureNumber": "H.R. 1",
        "congress": 119,
        "chamber": "house",
        "title": "To provide for reconciliation pursuant to title II of H. Con. Res. 14",
        "actedAt": "2025-07-04",
        "term": "47",
        "sourceUrl": "https://www.congress.gov/bill/119th-congress/house-bill/1",
        "sourceLabel": "Congress.gov — H.R. 1, 119th Congress",
        "issues": [
          {
            "issueKey": "lower_taxes",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Signed the law extending the 2017 individual income-tax rates and making them permanent instead of letting them expire.",
            "rationale": "Extends and makes permanent the 2017 individual income-tax rates."
          },
          {
            "issueKey": "tax_middle_class",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Locks in the 2017 rate schedule and adds temporary deductions for tip and overtime income.",
            "counts": "Lower taxes is the law's primary file; this issue is about who the relief reaches. The provisions that land here are the locked-in 2017 rate schedule and the temporary deductions for tip and overtime income.",
            "rationale": "Makes the 2017 individual income-tax rates permanent and adds temporary deductions for tips and overtime pay."
          },
          {
            "issueKey": "cut_spending",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Reduces federal spending across several mandatory programs to offset part of its tax provisions.",
            "counts": "This reconciliation law is judged on fourteen issues, and the spending reading is one title of it. That title reduces outlays across several mandatory programs — money the government will not spend, which is what this issue measures.",
            "rationale": "Reduces federal spending across several mandatory programs."
          },
          {
            "issueKey": "national_debt",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 65,
            "plain": "Nonpartisan Congressional Budget Office analysis projects the law adds trillions of dollars to federal deficits over a ten-year window.",
            "counts": "This reconciliation law is judged separately on fourteen issues, and the debt reading is of the package as a whole rather than any one title — the Congressional Budget Office's projection that it adds trillions of dollars to federal deficits over ten years.",
            "rationale": "Nonpartisan CBO analysis projects the Act adds trillions of dollars to federal deficits over ten years."
          },
          {
            "issueKey": "healthcare",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 60,
            "plain": "Pays for part of its cost with Medicaid and SNAP reductions that CBO estimates leave millions more people without insurance.",
            "counts": "Coverage is not the subject of a reconciliation law, but it is where part of the cost is found. The Medicaid and SNAP reductions that pay for the tax provisions are estimated by CBO to leave millions more people without insurance.",
            "rationale": "Offsets part of its cost with Medicaid and SNAP reductions the CBO estimates leave millions more people uninsured.",
            "circularWithStance": true,
            "circularNote": "The stance card on this issue is titled \"H.R.1: Medicaid & SNAP\" and exists to report this law's projected coverage effect. The card is downstream of this document, so this document cannot test it."
          },
          {
            "issueKey": "border_security",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Appropriates money for border-barrier construction and for border enforcement personnel.",
            "counts": "One title of the law reaches this issue directly, appropriating money for barrier construction and for border enforcement personnel. It is filed as a section of a broad law rather than as border legislation.",
            "rationale": "Funds border-barrier construction and border enforcement personnel."
          },
          {
            "issueKey": "climate_action",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 55,
            "plain": "Phases out and repeals the clean-energy and electric-vehicle tax credits enacted in 2022.",
            "counts": "The law touches this issue through the tax code rather than through environmental rules: the clean-energy and electric-vehicle credits enacted in 2022 are phased out and repealed.",
            "rationale": "Phases out and repeals clean-energy and electric-vehicle tax credits enacted in 2022."
          },
          {
            "issueKey": "deportations",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Appropriates tens of billions of dollars for immigration detention and removal operations.",
            "counts": "Removal operations are funded here rather than authorized here. Tens of billions of dollars are appropriated for immigration detention and removal, which is what files a reconciliation law on this issue.",
            "rationale": "Appropriates tens of billions of dollars for immigration detention and removal operations."
          },
          {
            "issueKey": "family_support",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Raises the child tax credit to $2,200 per child and makes that level permanent — one provision inside a broad reconciliation law, not a family-policy bill.",
            "counts": "This issue is about direct support to households raising children. The single provision that reaches it is the child tax credit, raised to $2,200 per child and made permanent at that level.",
            "rationale": "Raises the child tax credit to $2,200 per child and makes it permanent."
          },
          {
            "issueKey": "energy_production",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Expands onshore and offshore oil, gas and coal leasing and speeds fossil-fuel permitting — a section of a broad law rather than its purpose.",
            "counts": "Output is the question this issue asks, and the law answers it in one title: expanded onshore and offshore oil, gas and coal leasing, and faster permitting for fossil-fuel projects.",
            "rationale": "Expands onshore and offshore oil, gas, and coal leasing and speeds fossil-fuel permitting."
          },
          {
            "issueKey": "strong_defense",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Adds a large increase in defense and military spending.",
            "counts": "Defense is not this law's subject and it is filed here for one reason: a large increase in defense and military spending, carried alongside the tax provisions rather than through the annual authorization.",
            "rationale": "Adds a large increase in defense and military spending."
          },
          {
            "issueKey": "lands_energy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Opens additional federal lands and waters to energy leasing — one title of a broad law, not its subject.",
            "counts": "The federal estate is the subject here. One title of the law opens additional federal lands and waters to energy leasing, which is a narrower claim than the law's own purpose.",
            "rationale": "Opens additional federal lands and waters to energy leasing."
          },
          {
            "issueKey": "edu_college_cost",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 40,
            "plain": "Restricts graduate and parent student-loan borrowing and narrows the repayment options attached to it.",
            "counts": "The promise on file is about what a family pays for higher education; this title works the borrowing side of that bill — how much graduate students and parents may borrow, and on what terms. The curation records it as a narrow link, because the platform is silent on borrowing.",
            "rationale": "Restricts graduate and parent student-loan borrowing and repayment options."
          },
          {
            "issueKey": "school_choice",
            "direction": "advances",
            "isPrimary": false,
            "weight": 35,
            "plain": "Creates a federal tax credit for donations to K-12 private-school scholarship organizations — a single provision, and an indirect route to the goal.",
            "counts": "This issue is about routing public support to schools families pick for themselves. The law's route is indirect — a federal tax credit for donations to K-12 private-school scholarship organizations — and it is one provision, not a program.",
            "rationale": "Creates a federal tax credit for donations to K-12 private-school scholarship organizations."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-07-04",
            "authority": "Passed by Congress and signed by the President",
            "basis": "enacted_law_published",
            "sourceLabel": "GovInfo — Public Law 119-21, enrolled text as published by GPO",
            "sourceUrl": "https://www.govinfo.gov/content/pkg/PLAW-119publ21/pdf/PLAW-119publ21.pdf",
            "note": "Enacted and published as Public Law 119-21, approved July 4, 2025. Nothing on file repeals it. This states that the law exists and stands as published; it is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "signed_law",
        "documentId": "Public Law 119-26",
        "measureNumber": "S. 331",
        "congress": 119,
        "chamber": "senate",
        "title": "Halt All Lethal Trafficking of Fentanyl Act",
        "actedAt": "2025-07-16",
        "term": "47",
        "sourceUrl": "https://www.congress.gov/bill/119th-congress/senate-bill/331",
        "sourceLabel": "Congress.gov — S. 331, 119th Congress",
        "issues": [
          {
            "issueKey": "immig_fentanyl",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Signed the law placing fentanyl-related substances on schedule I as an entire class, so a chemist cannot stay ahead of it by altering one molecule at a time.",
            "rationale": "Section 2 amends section 202(c) of the Controlled Substances Act to place fentanyl-related substances, including their salts and isomers, on schedule I as a class rather than one compound at a time."
          },
          {
            "issueKey": "tough_on_crime",
            "direction": "advances",
            "isPrimary": false,
            "weight": 75,
            "plain": "Class scheduling brings schedule I offenses and penalties to bear on a whole family of related compounds at once.",
            "counts": "Fentanyl scheduling is the law's subject; this issue is about penalties. Class-wide scheduling is what connects them, bringing schedule I offenses and their penalties to bear on a whole family of related compounds at once.",
            "rationale": "Class scheduling brings the offences and penalties attached to schedule I to bear on a whole family of related substances."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-07-16",
            "authority": "Passed by Congress and signed by the President",
            "basis": "enacted_law_published",
            "sourceLabel": "GovInfo — Public Law 119-26, enrolled text as published by GPO",
            "sourceUrl": "https://www.govinfo.gov/content/pkg/PLAW-119publ26/html/PLAW-119publ26.htm",
            "note": "Enacted and published as Public Law 119-26, approved July 16, 2025, at 139 Stat. 409. Nothing on file repeals or amends it. This states that the law exists and stands as published; it is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14317",
        "executiveOrderNumber": 14317,
        "title": "Creating Schedule G in the Excepted Service",
        "actedAt": "2025-07-17",
        "publishedAt": "2025-07-23",
        "term": "47",
        "frCitation": "90 FR 34753",
        "frDocumentNumber": "2025-13925",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/07/23/2025-13925/creating-schedule-g-in-the-excepted-service",
        "sourceLabel": "Federal Register — Executive Order 14317, 90 FR 34753",
        "issues": [
          {
            "issueKey": "civil_service_control",
            "direction": "advances",
            "isPrimary": true,
            "weight": 70,
            "plain": "Created Schedule G for noncareer policy-making jobs that turn over with a new President, and switched off the civil-service removal rules for them.",
            "rationale": "Section 1 states the gap: Schedule C covers noncareer excepted service positions of a confidential or policy-determining character and Schedule Policy/Career covers career positions of that character, but 'there is, however, no excepted service schedule for noncareer positions of a policy-making or policy-advocating character'. Section 3 directs that appointments to such positions, where they are normally subject to change as a result of a Presidential transition, shall be made under Schedule G. Section 4(a) amends 5 CFR 6.2 to add Schedule G to the schedules OPM excepts from the competitive service, and section 4(b) amends 5 CFR 6.4 so that the Civil Service Rules and Regulations shall not apply to removals from positions listed in Schedule G alongside Schedules A, C, D, E and Policy/Career. Section 5(b) directs the Secretary of Veterans Affairs, in making Schedule G appointments, to consider whether prospective appointees 'would be suitable exponents of the President's policies' while not taking political affiliation or political activity into account. Creating an excepted personnel category and detaching the removal rules from it is the mechanism this key records."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-07-23",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14317 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/07/23/2025-13925/creating-schedule-g-in-the-excepted-service",
            "note": "Signed July 17, 2025 and published July 23, 2025 at 90 FR 34753. The register's own record for this document carries no disposition note at all: no later presidential action has revoked, amended, reinstated or superseded it. This is a statement about the register's record of presidential action and is not a statement about any challenge to the order."
          }
        ]
      },
      {
        "actionClass": "signed_law",
        "documentId": "Public Law 119-27",
        "measureNumber": "S. 1582",
        "congress": 119,
        "chamber": "senate",
        "title": "Guiding and Establishing National Innovation for U.S. Stablecoins Act",
        "actedAt": "2025-07-18",
        "term": "47",
        "sourceUrl": "https://www.congress.gov/bill/119th-congress/senate-bill/1582",
        "sourceLabel": "Congress.gov — S. 1582, 119th Congress",
        "issues": [
          {
            "issueKey": "crypto_cbdc",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Signed the law setting the federal rules for payment stablecoins: who may issue them, which banking regulator supervises each class of issuer, and what reserves and disclosures they must carry.",
            "rationale": "Creates the federal regulatory regime for payment stablecoins — who may issue them, which federal banking agency supervises each class of issuer, and what reserve and disclosure obligations attach."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-07-18",
            "authority": "Passed by Congress and signed by the President",
            "basis": "enacted_law_published",
            "sourceLabel": "GovInfo — Public Law 119-27, enrolled text as published by GPO",
            "sourceUrl": "https://www.govinfo.gov/content/pkg/PLAW-119publ27/html/PLAW-119publ27.htm",
            "note": "Enacted and published as Public Law 119-27, approved July 18, 2025, at 139 Stat. 419. Nothing on file repeals or amends it. This states that the law exists and stands as published; it is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "signed_law",
        "documentId": "Public Law 119-28",
        "measureNumber": "H.R. 4",
        "congress": 119,
        "chamber": "house",
        "title": "Rescissions Act of 2025",
        "actedAt": "2025-07-24",
        "term": "47",
        "sourceUrl": "https://www.congress.gov/bill/119th-congress/house-bill/4",
        "sourceLabel": "Congress.gov — H.R. 4, 119th Congress",
        "issues": [
          {
            "issueKey": "cut_spending",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Signed the law cancelling appropriated money that had not yet been obligated, account by account, on the President's own rescission request — foreign assistance and public broadcasting among them.",
            "counts": "Rescission is the one instrument that takes back money Congress has already appropriated. This law does exactly that, account by account, which lands directly on whether federal spending goes down.",
            "rationale": "Cancels unobligated balances of budget authority already appropriated, item by item, on the President's own rescission request — foreign assistance and public-broadcasting accounts among them."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-07-24",
            "authority": "Passed by Congress and signed by the President",
            "basis": "enacted_law_published",
            "sourceLabel": "GovInfo — Public Law 119-28, enrolled text as published by GPO",
            "sourceUrl": "https://www.govinfo.gov/content/pkg/PLAW-119publ28/html/PLAW-119publ28.htm",
            "note": "Enacted and published as Public Law 119-28, approved July 24, 2025, at 139 Stat. 467. Nothing on file repeals or amends it. This states that the law exists and stands as published; it is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14353",
        "executiveOrderNumber": 14353,
        "title": "Assuring the Security of the State of Qatar",
        "actedAt": "2025-09-29",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/10/06/2025-19483/assuring-the-security-of-the-state-of-qatar",
        "sourceLabel": "Federal Register — Executive Order 14353, 90 FR 48143",
        "frCitation": "90 FR 48143",
        "frDocumentNumber": "2025-19483",
        "publishedAt": "2025-10-06",
        "issues": [
          {
            "issueKey": "war_powers",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 85,
            "plain": "Committed the United States in advance to defend another country by military means if that country is attacked, and set up standing joint war planning to carry it out — a forward commitment made by order alone, with no congressional authorization named in it.",
            "counts": "War powers asks who may commit the country to fight. This order answers by making the commitment itself: a promise to defend another country by military means, with standing joint war planning behind it and no congressional authorization named.",
            "rationale": "Section 1 makes it the policy of the United States “to guarantee the security and territorial integrity of the State of Qatar against external attack.” Section 2(a) provides that the United States “shall regard any armed attack on the territory, sovereignty, or critical infrastructure of the State of Qatar as a threat to the peace and security of the United States,” and section 2(b) that in that event the United States “shall take all lawful and appropriate measures—including diplomatic, economic, and, if necessary, military—to defend the interests of the United States and of the State of Qatar and to restore peace and stability.” Section 2(c) directs the Secretary of War, in coordination with the Secretary of State and the Director of National Intelligence, to “maintain joint contingency planning” with Qatar for a rapid and coordinated response. The order rests on “the authority vested in me as President by the Constitution and the laws of the United States” and identifies no treaty, statute or authorization for the use of military force. Mapped as opposing the congressional war-power chip because the instrument is itself the whole authorization for what it promises."
          },
          {
            "issueKey": "restraint",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 75,
            "plain": "A standing promise to fight for another country if it is attacked is a new open-ended military commitment, not the winding down of one.",
            "counts": "This issue tracks whether commitments abroad are being wound down or added to. The order adds one: guaranteeing another state's security becomes United States policy, on a trigger no narrower than any armed attack, with no end date behind it.",
            "rationale": "Sections 1 and 2, quoted in the war_powers rationale on this row. Filed against the restraint chip because the commitment the order creates carries no end date, no sunset and no triggering condition narrower than “any armed attack” on the covered state’s territory, sovereignty or critical infrastructure, and because section 2(c) makes the planning for it continuous rather than contingent on a later decision. The mapping records what the order commits the United States to do; it makes no claim about whether that commitment was wise."
          },
          {
            "issueKey": "america_first_fp",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 70,
            "plain": "The stated doctrine presses allies to carry more of their own defense; this order has the United States take on the defense of one instead. A narrower link — the order is a security guarantee, not a foreign-aid or burden-sharing instrument.",
            "counts": "The doctrine on file presses allies to carry more of their own defense. This order runs the other way for one of them — the United States guarantees that state's security, and the order asks nothing in return and sets no cost-sharing condition.",
            "rationale": "The stated position on this chip is a doctrine of pressing allies to fund their own defense and of questioning open-ended commitments abroad. Section 1 of this order runs the other way for one ally: it makes guaranteeing that state’s security and territorial integrity the policy of the United States, and section 2(b) puts American military means behind the guarantee if an attack comes. The order asks nothing of the covered state in return and sets no cost-sharing condition. Mapped below the weight given to the war_powers reading because the stated doctrine is written about aid and burden-sharing rather than about defense guarantees, so the tension is real but secondary."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-10-06",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14353 document record, 90 FR 48143",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/10/06/2025-19483/assuring-the-security-of-the-state-of-qatar",
            "note": "Signed September 29, 2025 and published October 6, 2025 at 90 FR 48143. The register’s document record for this order carries no disposition note and there is no later presidential document revoking, amending or superseding it, so it stands as published. This describes the register’s record of presidential action and is not a statement about any challenge to the order."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14358",
        "executiveOrderNumber": 14358,
        "title": "Modifying Reciprocal Tariff Rates Consistent With the Economic and Trade Arrangement Between the United States and the People’s Republic of China",
        "actedAt": "2025-11-04",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/11/07/2025-19826/modifying-reciprocal-tariff-rates-consistent-with-the-economic-and-trade-arrangement-between-the",
        "sourceLabel": "Federal Register — Executive Order 14358, 90 FR 50729",
        "frCitation": "90 FR 50729",
        "frDocumentNumber": "2025-19826",
        "publishedAt": "2025-11-07",
        "issues": [
          {
            "issueKey": "tariffs_china",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 55,
            "plain": "Kept the higher China tariff rates switched off for a further twelve months under a negotiated trade arrangement, extending a suspension rather than collecting the duties.",
            "counts": "This issue is about whether the China duties are charged. The order keeps the higher rates suspended for another twelve months under a negotiated arrangement, so for that period they sit on the books uncollected.",
            "rationale": "Section 1 recounts that the heightened ad valorem duties on PRC goods imposed by Executive Order 14257 as amended were suspended in Executive Order 14298 of May 12, 2025 and Executive Order 14334 of August 11, 2025 following discussions with the PRC. Section 2 directs that \"Heading 9903.01.63 and subdivision (v)(xvii)(10) of U.S. note 2 to subchapter III of chapter 99 of the Harmonized Tariff Schedule of the United States shall continue to be suspended until 12:01 a.m. eastern standard time on November 10, 2026.\" Mapped opposes because the chip is about USING tariffs to counter China and this instrument holds them in abeyance; mapped at reduced weight and described in `plain` as a suspension because section 3(b) preserves the power to reimpose them if the PRC does not honour the arrangement."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-11-07",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14358 document record, 90 FR 50729",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/11/07/2025-19826/modifying-reciprocal-tariff-rates-consistent-with-the-economic-and-trade-arrangement-between-the",
            "note": "Signed November 4, 2025 and published November 7, 2025 at 90 FR 50729. The register’s disposition record for this document is empty — no revocation and no supersession — so it stands as published. Read the limit of that carefully: the reciprocal duties whose suspension this order extended were themselves ended on February 20, 2026 by Executive Order 14389. This row does not assert a standing beyond what the register shows, and it is not a statement about any challenge to the order."
          }
        ]
      },
      {
        "actionClass": "signed_law",
        "documentId": "Public Law 119-37",
        "measureNumber": "H.R. 5371",
        "congress": 119,
        "chamber": "house",
        "title": "Continuing Appropriations, Agriculture, Legislative Branch, Military Construction and Veterans Affairs, and Extensions Act, 2026",
        "actedAt": "2025-11-12",
        "term": "47",
        "sourceUrl": "https://www.congress.gov/bill/119th-congress/house-bill/5371",
        "sourceLabel": "Congress.gov — H.R. 5371, 119th Congress",
        "issues": [
          {
            "issueKey": "cut_spending",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 90,
            "plain": "Signed the funding law that bars federal funds from being used for any reduction in force, voids the reductions taken since October 1, 2025, and orders those employees reinstated with back pay. Signing it stopped workforce cuts rather than making them.",
            "counts": "Shrinking the federal payroll is a spending cut, and this issue counts it. This law bars reductions in force, voids the ones already taken and orders those employees reinstated with back pay.",
            "rationale": "Section 120(a) provides that no federal funds may be used to initiate, carry out, implement or otherwise notice a reduction in force to reduce the number of employees within any department, agency or office of the Federal Government, and section 120(b) applies that to all civilian positions without regard to the source of their funding. Section 120(e) provides that any reduction in force taken by an Executive Agency between October 1, 2025 and enactment \"shall have no force or effect\", requires each notice to be rescinded, returns the employee to employment status as of September 30, 2025 without interruption, and directs back pay."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-11-12",
            "authority": "Passed by Congress and signed by the President",
            "basis": "enacted_law_published",
            "sourceLabel": "GovInfo — Public Law 119-37, enrolled text as published by GPO",
            "sourceUrl": "https://www.govinfo.gov/content/pkg/PLAW-119publ37/html/PLAW-119publ37.htm",
            "note": "Enacted and published as Public Law 119-37, approved November 12, 2025, at 139 Stat. 495. This states that the law exists and stands as published; it is not a statement about any challenge to it."
          },
          {
            "status": "expired",
            "effectiveAt": "2026-01-30",
            "authority": "By the terms of the Act itself",
            "basis": "enacted_law_published",
            "sourceLabel": "GovInfo — Public Law 119-37, section 106(3), enrolled text as published by GPO",
            "sourceUrl": "https://www.govinfo.gov/content/pkg/PLAW-119publ37/html/PLAW-119publ37.htm",
            "note": "Section 106 of division A provides that the appropriations, funds and authority granted by the Act are available until the first of three events, the last of which is the expiration date of January 30, 2026; section 120(a)'s prohibition on reductions in force runs \"during the period between the date of enactment of this Act and the date specified in section 106(3)\", so it lapsed on that date. Section 120(e) is different in kind and is not what expired: it voided the reductions in force already taken, rescinded the notices and directed back pay, and it had done so before the date above. This row is read from the Act's own text and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14360",
        "executiveOrderNumber": 14360,
        "title": "Modifying the Scope of the Reciprocal Tariffs With Respect to Certain Agricultural Products",
        "actedAt": "2025-11-14",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/11/25/2025-21203/modifying-the-scope-of-the-reciprocal-tariffs-with-respect-to-certain-agricultural-products",
        "sourceLabel": "Federal Register — Executive Order 14360, 90 FR 54091",
        "frCitation": "90 FR 54091",
        "frDocumentNumber": "2025-21203",
        "publishedAt": "2025-11-25",
        "issues": [
          {
            "issueKey": "tariffs_prices",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Pulled a list of agricultural products out of the reciprocal tariff and ordered refunds of duties already collected on them.",
            "counts": "Pulling farm goods out of the reciprocal tariff, and refunding duties already collected on them, takes the tariff component back out of what those imports cost — the direct form of relief this issue measures.",
            "rationale": "Section 1 determines that certain agricultural products shall not be subject to the reciprocal tariff imposed under Executive Order 14257, as amended, and issues updated versions of that order's Annex II; section 2 modifies the Harmonized Tariff Schedule accordingly effective for goods entered on or after 12:01 a.m. eastern standard time on November 13, 2025 — a day before signature — and provides that to the extent implementation requires a refund of duties collected, refunds shall be processed through U.S. Customs and Border Protection's standard procedures."
          },
          {
            "issueKey": "tariffs_growth",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 65,
            "plain": "Narrows the reciprocal tariff's coverage, giving domestic demand and domestic production capacity — not a concession from a trading partner — as part of the reason.",
            "counts": "The carve-out is filed on the industry question, and not only on the price rows, because the order gives domestic production capacity as part of its reason — goods the country does not make enough of come out of the tariff, rather than the tariff being used to build that capacity.",
            "rationale": "Removes a class of goods from the reciprocal tariff's coverage, and gives as the grounds for doing so the President's consideration of \"current domestic demand for certain products, and current domestic capacity to produce certain products\" alongside the status of negotiations — a narrowing of the instrument driven in part by domestic supply conditions rather than by anything a trading partner conceded."
          },
          {
            "issueKey": "cost_living",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Took the reciprocal-tariff duty back off imported food — coffee, bananas, beef and other farm goods the United States does not grow enough of — so the tariff stopped showing up in grocery prices.",
            "counts": "Groceries are the consumer-goods category the affordability directive named, and this is the only instrument in the record that reaches food prices directly — coffee, bananas and beef come back out of the tariff, with refunds for duties already collected.",
            "rationale": "Section 2 modifies the Harmonized Tariff Schedule as provided in Annex I, effective for goods entered for consumption on or after 12:01 a.m. eastern standard time on November 13, 2025, and provides for refunds of duties already collected. Section 1 states the decision followed monitoring of \"current domestic demand for certain products, and current domestic capacity to produce certain products.\" Filed as a secondary mapping on a document already in this record for its tariffs_prices and tariffs_growth mappings: the household-grocery reading is a distinct issue from the general price reading, and this is the only instrument in the record that reaches food prices directly."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-11-25",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14360 document record, 90 FR 54091",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/11/25/2025-21203/modifying-the-scope-of-the-reciprocal-tariffs-with-respect-to-certain-agricultural-products",
            "note": "The register's disposition record for this order carries three cross-references — back to Executive Order 14257 of April 2, 2025 and Executive Order 14346 of September 5, 2025, the orders whose annexes it updates, and forward to the notice of March 24, 2026 at 91 FR 15517, which continued the national emergency declared in Executive Order 14257 — and no entry revoking or superseding it, so it stands as published. Read the limit of that carefully: the duties this order carved products out of were themselves ended on February 20, 2026 by Executive Order 14389, and the order that imposed them was held unauthorized the same day. This row does not assert a standing beyond what the register shows, and it is not a statement about any challenge to this order."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14373",
        "executiveOrderNumber": 14373,
        "title": "Safeguarding Venezuelan Oil Revenue for the Good of the American and Venezuelan People",
        "actedAt": "2026-01-09",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2026/01/15/2026-00831/safeguarding-venezuelan-oil-revenue-for-the-good-of-the-american-and-venezuelan-people",
        "sourceLabel": "Federal Register — Executive Order 14373, 91 FR 2045",
        "frCitation": "91 FR 2045",
        "frDocumentNumber": "2026-00831",
        "publishedAt": "2026-01-15",
        "issues": [
          {
            "issueKey": "america_first_fp",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 75,
            "plain": "Declared a new national emergency so the United States could hold another government's oil revenue in Treasury custody, and named that country's economic and political stability an American foreign policy objective the order says must not fail.",
            "counts": "This issue tracks open-ended commitments abroad. The order makes another country's economic and political stability a named United States objective and puts the Treasury in custody of that country's oil revenue, for a period the order does not bound.",
            "rationale": "Section 1 finds that attachment or other judicial process against the covered funds “will substantially interfere with our critical efforts to ensure economic and political stability in Venezuela,” and that the failure of those efforts “would jeopardize major foreign policy objectives of the United States,” which the section lists as ending illegal immigration and illicit narcotics flows, “protecting American interests against malign actors such as Iran and Hezbollah,” and “bringing peace, prosperity, and stability to the Venezuelan people and to the Western Hemisphere more generally.” On that finding the order declares a national emergency under the International Emergency Economic Powers Act and the National Emergencies Act. Section 3 renders any attachment, judgment, lien, execution or garnishment against the covered funds null and void and bars any transfer of them except under a licence issued under the order. Section 4 finds the funds are property of that government, held by the United States “solely in a custodial and governmental capacity,” and “held pending sovereign disposition for public, governmental, or diplomatic purposes determined by the Secretary of State, on behalf of the Government of Venezuela.” Mapped as opposing the America-First chip because that chip is written around questioning open-ended commitments abroad, and this order takes one on: it makes another country’s stabilization a named United States objective and puts the Treasury in the position of custodian for that country’s resource revenue for a period the order does not bound."
          },
          {
            "issueKey": "venezuela_policy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Declared a national emergency over Venezuelan oil revenue held by the United States, voided any court attachment of it and held it in Treasury custody for the Government of Venezuela.",
            "counts": "Venezuela is the order’s own subject: every section is addressed to funds the order finds are the property of the Government of Venezuela.",
            "rationale": "Venezuela is the order’s own subject: section 1 finds that judicial process against the covered funds would interfere with efforts to ensure economic and political stability in Venezuela, section 3 renders any attachment, judgment, lien, execution or garnishment against them null and void, and section 4 holds them pending disposition on behalf of the Government of Venezuela. Filed alongside the America First row, not in place of it. The key names a country, so no side is read on it; the direction field records the order’s own action."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2026-01-15",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14373 document record, 91 FR 2045",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/01/15/2026-00831/safeguarding-venezuelan-oil-revenue-for-the-good-of-the-american-and-venezuelan-people",
            "note": "Signed January 9, 2026 and published January 15, 2026 at 91 FR 2045. The register’s document record carries no disposition note and no later presidential document revokes, amends or supersedes it; the later register entries that refer to it are notices of Treasury general licences issued under its own authority, which leave the order in place. This describes the register’s record of presidential action and is not a statement about any challenge to the order."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Proclamation 11010",
        "title": "Ensuring Affordable Beef for the American Consumer",
        "actedAt": "2026-02-06",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2026/02/13/2026-03050/ensuring-affordable-beef-for-the-american-consumer",
        "sourceLabel": "Federal Register — Proclamation 11010, 91 FR 7107",
        "frCitation": "91 FR 7107",
        "frDocumentNumber": "2026-03050",
        "publishedAt": "2026-02-13",
        "issues": [
          {
            "issueKey": "cost_living",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Raised the 2026 beef import quota by 80,000 metric tons of lean trimmings, released quarterly and allocated to Argentina, on a determination that domestic supply would not meet demand at reasonable prices.",
            "counts": "A formal supply action aimed at making a staple consumer food more affordable.",
            "rationale": "Increases the calendar-year 2026 in-quota quantity of the beef tariff-rate quota by 80,000 metric tons of lean beef trimmings, released in four quarterly tranches and allocated in its entirety to Argentina, on the determination that domestic supply would otherwise be inadequate to meet domestic demand at reasonable prices."
          },
          {
            "issueKey": "tariffs_prices",
            "direction": "advances",
            "isPrimary": false,
            "weight": 85,
            "plain": "Enlarging the quota lets that beef enter at the low in-quota tariff rate instead of the high over-quota rate — a trade barrier lowered to hold a grocery price down.",
            "counts": "A tariff barrier lowered for the stated purpose of holding a consumer price down — the exact trade-off this issue is about.",
            "rationale": "Lowers a tariff barrier for the stated purpose of holding a consumer price down: the proclamation enlarges the in-quota quantity so that beef entering under the quota pays the low in-quota rate rather than the over-quota rate, on the President's determination that domestic supply would otherwise be inadequate to meet domestic demand at reasonable prices."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2026-02-13",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Proclamation 11010 document record, 91 FR 7107",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/02/13/2026-03050/ensuring-affordable-beef-for-the-american-consumer",
            "note": "The register's disposition record for this proclamation carries no cross-references at all, so nothing has revoked, amended or superseded it and it stands as published. Standing describes the instrument, not its effect: this row asserts that the quota increase is on foot and asserts nothing about the price of beef. This is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14389",
        "executiveOrderNumber": 14389,
        "title": "Ending Certain Tariff Actions",
        "actedAt": "2026-02-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2026/02/25/2026-03832/ending-certain-tariff-actions",
        "sourceLabel": "Federal Register — Executive Order 14389, 91 FR 9437",
        "frCitation": "91 FR 9437",
        "frDocumentNumber": "2026-03832",
        "publishedAt": "2026-02-25",
        "issues": [
          {
            "issueKey": "tariffs_china",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 70,
            "plain": "Ended the tariffs he had imposed on China under emergency economic powers, ordering agencies to stop collecting them as soon as practicable.",
            "counts": "The duties this order ends include the ones on PRC goods imposed under Executive Order 14195 — the instrument that built this issue's record — so stopping their collection lands directly on it.",
            "rationale": "Section 1 provides that the additional ad valorem duties imposed under IEEPA in Executive Order 14195 as amended — the synthetic-opioid duties on the PRC — along with those in Executive Orders 14193, 14194, 14245, 14257, 14323, 14329, 14380 and 14382, \"shall no longer be in effect and, as soon as practicable, shall no longer be collected.\" Section 2(a) directs every agency head to \"take all appropriate steps to end\" those duties and to \"immediately begin taking steps to effectuate this order.\""
          },
          {
            "issueKey": "tariffs_growth",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 70,
            "plain": "Switched off the whole emergency-powers tariff program at once, removing the import duties that were the instrument of the reshoring case.",
            "counts": "Tariffs are the instrument the reshoring case on this issue rests on. This order switches nine of them off at once, the reciprocal tariff among them.",
            "rationale": "Section 1, above, reaches nine orders including Executive Order 14257, the reciprocal-tariff order whose stated ground was that persistent goods trade deficits had hollowed out the domestic manufacturing base. Mapped opposes because the chip is about USING tariffs to reshore manufacturing and this instrument ends their collection."
          },
          {
            "issueKey": "tariffs_prices",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Removing the duties takes the tariff component back out of the price of the covered imports.",
            "counts": "This issue is about what a tariff adds at the till. Ending collection across nine orders, with refunds processed for duties already paid, removes that addition from every import those orders covered.",
            "rationale": "Section 1 ends collection of the additional ad valorem duties; section 2(b) directs the Secretary of Commerce, the Secretary of Homeland Security and the United States Trade Representative to implement, and section 2(a) provides for refunds of duties collected to be processed under standard Customs procedures. Mapped advances because the chip asks that families be shielded from tariff-driven price increases."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2026-02-25",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14389 document record, 91 FR 9437",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/02/25/2026-03832/ending-certain-tariff-actions",
            "note": "Signed February 20, 2026 and published February 25, 2026 at 91 FR 9437. The register’s disposition record for this document carries eleven cross-references to the orders it unwinds and to Proclamation 11012 and Executive Order 14388 of the same day, and no entry revoking or superseding it, so it stands as published. This is a statement about the register’s record of presidential action and is not a statement about any challenge to the order."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Proclamation 11012",
        "title": "Imposing a Temporary Import Surcharge To Address Fundamental International Payments Problems",
        "actedAt": "2026-02-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2026/02/25/2026-03824/imposing-a-temporary-import-surcharge-to-address-fundamental-international-payments-problems",
        "sourceLabel": "Federal Register — Proclamation 11012, 91 FR 9339",
        "frCitation": "91 FR 9339",
        "frDocumentNumber": "2026-03824",
        "publishedAt": "2026-02-25",
        "issues": [
          {
            "issueKey": "tariffs_growth",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Imposed a temporary 10 percent surcharge on imported articles under the balance-of-payments provision of the Trade Act, which allows up to 15 percent for up to 150 days.",
            "counts": "This issue tracks duties raised in domestic industry's favour. The surcharge is one — a 10 percent charge across imported articles — issued under the Trade Act's balance-of-payments provision rather than the trade-deficit authority behind the others.",
            "rationale": "Imposes an additional 10 percent ad valorem surcharge on articles imported into the United States, effective for goods entered on or after 12:01 a.m. eastern standard time on February 24, 2026, under section 122 of the Trade Act of 1974 (19 U.S.C. 2132), which permits an import surcharge of up to 15 percent for up to 150 days to deal with large and serious United States balance-of-payments deficits."
          },
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": false,
            "weight": 85,
            "plain": "Re-imposed broad import duties on the day the previous, differently authorized program ended, under a statute chosen for that purpose, so the trade-barrier posture continued without a gap.",
            "counts": "Trade posture, rather than any single duty, is the subject here. The surcharge landed on the day the earlier program ended and rested on a different statute, so the barrier stayed up without a gap.",
            "rationale": "Re-imposes broad-based import duties across nearly the whole tariff schedule on the day the previous, differently-authorized program ended, so the trade-barrier posture continues without interruption under a statute the President selected for that purpose."
          },
          {
            "issueKey": "tariffs_prices",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 75,
            "plain": "Applies to nearly all imported articles. The carve-out list — critical minerals, energy, fertilizers, medicines, some food and electronics — narrows it, but a broad surcharge still raises import costs on net.",
            "counts": "This issue is about what tariffs add to what people pay. The surcharge reaches nearly all imported articles, and its carve-out list narrows the reach without taking the charge off imported goods generally.",
            "rationale": "Applies a surcharge to nearly all imported articles. Paragraph 14 exempts a list of goods — critical minerals, bullion, energy, fertilizers, certain agricultural products, pharmaceuticals, certain electronics, vehicles, aerospace articles, goods already covered by section 232 actions, USMCA-qualifying duty-free Canadian and Mexican goods and CAFTA-DR textiles — and those carve-outs are recorded here rather than filed as relief, because a broad surcharge with a list of exceptions raises import costs on net and the chip on this issue is about everyday costs not rising."
          },
          {
            "issueKey": "cost_living",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 70,
            "plain": "A surcharge on nearly all imported articles raises what imported goods cost — thirteen months after the directive telling every agency to find emergency ways of bringing those costs down.",
            "counts": "The surcharge reaches imported consumer goods generally, one of the four costs the day-one affordability directive named, and it issued more than a year after it. Its carve-out list removes several of the other named categories, which is why this reading is a secondary one.",
            "rationale": "The stated position on this chip is the day-one directive to lower the cost of housing, health care, energy and consumer goods. This proclamation imposes an additional 10 percent ad valorem surcharge on articles imported into the United States under section 122 of the Trade Act of 1974. Its paragraph 14 carve-out list — critical minerals, bullion, energy, fertilizers, certain agricultural products, pharmaceuticals, certain electronics — removes several of the named categories from the charge, which is why this is filed below the weight of the primary mapping; the surcharge still reaches imported consumer goods generally, and it issued more than a year into the directive it sits against. Added in wave 12."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2026-02-25",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Proclamation 11012 document record, 91 FR 9339",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/02/25/2026-03824/imposing-a-temporary-import-surcharge-to-address-fundamental-international-payments-problems",
            "note": "The register's disposition record for this proclamation carries no cross-references at all, so nothing on the register has revoked, amended or superseded it and it stands as published. It is time-limited on its own face: section 122 of the Trade Act of 1974 permits a surcharge for a period of no more than 150 days from February 24, 2026 unless that period is extended by Act of Congress. NO STANDING IS ASSERTED FOR WHAT HAPPENED AT THE END OF THAT PERIOD. Nothing on the register discloses it, and no public law of the 119th Congress read in this pass extends the surcharge — but the absence of an extension among the laws published so far is not a citable disposition, and this lane files no standing it cannot cite. This is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Proclamation 11015",
        "title": "Commitment to Countering Cartel Criminal Activity",
        "actedAt": "2026-03-07",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2026/03/12/2026-04924/commitment-to-countering-cartel-criminal-activity",
        "sourceLabel": "Federal Register — Proclamation 11015, 91 FR 12285",
        "frCitation": "91 FR 12285",
        "frDocumentNumber": "2026-04924",
        "publishedAt": "2026-03-12",
        "issues": [
          {
            "issueKey": "war_powers",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 80,
            "plain": "Committed the United States to an armed campaign across the Western Hemisphere and to mobilizing partner militaries for it, by proclamation, with no congressional authorization named in the text.",
            "counts": "The commitment is why this is filed here rather than under crime or drugs: an armed campaign across the Western Hemisphere, with partner militaries mobilized for it, declared by proclamation and naming no authorization from Congress.",
            "rationale": "The preamble recites that the Secretary of War convened a coalition of military leaders and representatives from seventeen countries “demonstrating that the region is ready to operationalize hard power to defeat these threats,” and states that the United States “will address these grave dangers by use of any necessary resources and legally available authorities, together with our partner nations.” Numbered paragraph (1) proclaims that the covered organizations “should be demolished to the fullest extent possible,” qualified in the same clause by applicable law; paragraph (3) that the United States “will train and mobilize partner nation militaries” to dismantle them; paragraph (4) that the United States and its allies “should keep external threats at bay.” The proclamation issues “by virtue of the authority vested in me by the Constitution and the laws of the United States” and identifies no authorization for the use of military force. Mapped as opposing the congressional war-power chip because a hemisphere-wide commitment to armed action is asserted here as an executive act on its own authority."
          },
          {
            "issueKey": "restraint",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 75,
            "plain": "A proclamation committing the country to demolishing armed organizations abroad, using any necessary resources, opens a campaign rather than ending one.",
            "counts": "This issue tracks new open-ended military commitments. The proclamation makes one — no end date, no theatre narrower than the Western Hemisphere, and no ceiling on means beyond any necessary resources and legally available authorities.",
            "rationale": "Preamble and numbered paragraphs (1) through (4), quoted in the war_powers rationale on this row. Filed against the restraint chip because the commitment is open-ended in every dimension the document addresses: it names no end date, no theatre narrower than the Western Hemisphere, no ceiling on means beyond “any necessary resources and legally available authorities,” and an objective — demolition of the covered organizations “to the fullest extent possible” — that the document does not treat as achieved. The mapping records the commitment the document makes and asserts nothing about the campaign’s results."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2026-03-12",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Proclamation 11015 document record, 91 FR 12285",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/03/12/2026-04924/commitment-to-countering-cartel-criminal-activity",
            "note": "Signed March 7, 2026 and published March 12, 2026 at 91 FR 12285. The register’s document record carries no disposition note and no later presidential document revoking or superseding it, so it stands as published. This describes the register’s record of presidential action and is not a statement about any challenge to the proclamation."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14394",
        "executiveOrderNumber": 14394,
        "title": "Removing Regulatory Barriers to Affordable Home Construction",
        "actedAt": "2026-03-13",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2026/03/18/2026-05388/removing-regulatory-barriers-to-affordable-home-construction",
        "sourceLabel": "Federal Register — Executive Order 14394, 91 FR 13207",
        "frCitation": "91 FR 13207",
        "frDocumentNumber": "2026-05388",
        "publishedAt": "2026-03-18",
        "issues": [
          {
            "issueKey": "housing_build",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Ordered the Army Corps and the EPA to rewrite stormwater, wetlands and Clean Water Act permitting to cut housing construction costs, and told HUD, Commerce, Transportation and the housing finance regulator to identify rules to eliminate.",
            "rationale": "Directs the Army Corps of Engineers and the Environmental Protection Agency to revise stormwater, wetlands and Clean Water Act section 404 permitting requirements to reduce housing construction costs, and directs Commerce, HUD, Transportation and the Federal Housing Finance Agency to consider eliminating rules that constrain residential development."
          },
          {
            "issueKey": "cost_living",
            "direction": "advances",
            "isPrimary": false,
            "weight": 80,
            "plain": "Treats permitting delays and building mandates as a cause of high housing prices, and makes removing them administration policy.",
            "counts": "Housing is the largest fixed line in a typical household budget, and this order goes at the permitting cost of building more of it.",
            "rationale": "Sets as administration policy the reduction of regulatory barriers to building homes on the stated ground that permitting delays and mandates have driven up the cost of new housing and made it less affordable."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2026-03-18",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14394 document record, 91 FR 13207",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/03/18/2026-05388/removing-regulatory-barriers-to-affordable-home-construction",
            "note": "The register's disposition record for this order carries no cross-references, so nothing has revoked or superseded it and it stands as published. The order directs rulemaking rather than performing it, so this row asserts that the direction is on foot and asserts nothing about any rule that follows from it. This is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14399",
        "executiveOrderNumber": 14399,
        "title": "Ensuring Citizenship Verification and Integrity in Federal Elections",
        "actedAt": "2026-03-31",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2026/04/03/2026-06601/ensuring-citizenship-verification-and-integrity-in-federal-elections",
        "sourceLabel": "Federal Register — Executive Order 14399, 91 FR 17125",
        "frCitation": "91 FR 17125",
        "frDocumentNumber": "2026-06601",
        "publishedAt": "2026-04-03",
        "issues": [
          {
            "issueKey": "election_integrity",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Ordered state citizenship lists built from Social Security and Homeland Security records, told the Attorney General to prioritize prosecuting officials who issue federal ballots to ineligible people, and started a rulemaking on uniform mail-ballot envelopes.",
            "rationale": "Directs the transmission of State Citizenship Lists built from Social Security Administration records and the Department of Homeland Security's SAVE program, directs the Attorney General to prioritise investigation and prosecution of officials who issue federal ballots to ineligible individuals, and directs the Postmaster General to begin a rulemaking within 60 days on uniform standards for mail-in and absentee ballot envelopes."
          },
          {
            "issueKey": "voter_id",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Checks eligibility against existing federal citizenship records and puts a unique tracking barcode on outbound ballot mail so a ballot can be traced to the person it was sent to.",
            "counts": "This issue is about establishing that the person casting a ballot is eligible to. The order does it through records rather than documents at the polls: federal citizenship files checked against registrations, and a barcode tying outbound ballot mail to its addressee.",
            "rationale": "Builds federal citizenship verification for election eligibility on existing SSA and SAVE records, and requires unique Intelligent Mail barcode identifiers on outbound ballot mail so that ballots can be traced to an identified recipient."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2026-04-03",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14399 document record, 91 FR 17125",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/04/03/2026-06601/ensuring-citizenship-verification-and-integrity-in-federal-elections",
            "note": "The register's disposition record for this order carries no revoking or superseding entry, so it stands as published. The order itself states that appearing on a State Citizenship List does not by itself place anyone on the rolls and that State and Federal registration law still applies, so this row asserts that the order is on foot and asserts nothing about any registration outcome. This is not a statement about any challenge to it."
          },
          {
            "status": "in_force",
            "effectiveAt": "2026-05-28",
            "authority": "U.S. District Court for the District of Columbia (Judge Carl J. Nichols)",
            "basis": "court_ruling",
            "sourceLabel": "D.D.C. — Democratic Senatorial Campaign Committee v. Trump, No. 1:26-cv-01114 (CJN) (consolidated), Memorandum Opinion of May 28, 2026 (ECF 143)",
            "sourceUrl": "https://storage.courtlistener.com/recap/gov.uscourts.dcd.291053/gov.uscourts.dcd.291053.143.0_1.pdf",
            "note": "THE CURRENT STANDING, and a row that exists because the register alone can no longer describe this order. It is under challenge: LULAC v. Executive Office of the President, No. 1:26-cv-01132, was filed in the District of Columbia on April 2, 2026 naming this order by title and asking that Sections 2(a), 3(b)(iii) and 3(b)(iv) be enjoined, and on April 14, 2026 it was consolidated with NAACP v. Trump, No. 1:26-cv-01151, into the lead case above. On May 28, 2026 the court DENIED the motions for a preliminary injunction. Read what that denial is and is not. The claims against Section 3 were held unripe because the Postal Service has issued neither a proposed nor a final rule; the claims against Section 2(a) failed for want of a showing of likely standing and imminent irreparable harm because no State Citizenship List has been created or transmitted and no State has acted on one; and the opinion states that plaintiffs may renew their motions if and when those actions occur. NO COURT HAS UPHELD THIS ORDER. Nothing enjoins it — that is what this row says and the whole of what it says. Notices of appeal were entered June 1, 2026 and the appeal was transmitted to the Court of Appeals on June 2, 2026."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Proclamation 11020",
        "title": "Adjusting Imports of Pharmaceuticals and Pharmaceutical Ingredients Into the United States",
        "actedAt": "2026-04-02",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2026/04/09/2026-06956/adjusting-imports-of-pharmaceuticals-and-pharmaceutical-ingredients-into-the-united-states",
        "sourceLabel": "Federal Register — Proclamation 11020, 91 FR 18183",
        "frCitation": "91 FR 18183",
        "frDocumentNumber": "2026-06956",
        "publishedAt": "2026-04-09",
        "issues": [
          {
            "issueKey": "health_drug_prices",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 80,
            "plain": "Put a 100 percent border duty on imported patented medicines and their listed ingredients, with lower rates for named countries and for firms whose onshoring plans are approved. Generics, biosimilars and a list of specialty therapies are exempt, but the charge lands on patented drugs at the border.",
            "counts": "This issue is about what patients pay for medicine. A 100 percent duty at the border on patented drugs and their listed ingredients is a charge on that supply, whatever onshoring it is meant to induce.",
            "rationale": "Clause (3)(a) subjects imports of patented pharmaceuticals and associated pharmaceutical ingredients listed in Annex I to a 100 percent ad valorem duty rate. Clause (3)(b) sets that rate at 20 percent for products of companies whose onshoring plans the Secretary has approved, rising to 100 percent on April 2, 2030; clause (3)(c) sets 15 percent for products of Japan, the European Union, the Republic of Korea, and Switzerland and Liechtenstein jointly, and 10 percent for the United Kingdom. Paragraph 11 records that generic and biosimilar products are not subject to section 232 duties at this time, and clause (3)(d) sets a zero rate for orphan drugs, nuclear medicines, plasma derived therapies, fertility treatments, cell and gene therapies and antibody drug conjugates. The charge therefore falls on the patented medicines the proclamation names, and it is collected at the border on the imported article."
          },
          {
            "issueKey": "tariffs_prices",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 75,
            "plain": "A 100 percent duty is the steepest rate on any product line in this record, and the proclamation's own findings place the bulk of covered supply outside the country.",
            "counts": "Medicines are a household purchase, and this is the steepest rate on any product line in this record. The proclamation's own findings place the bulk of the covered supply outside the border, where the duty applies.",
            "rationale": "A duty of 100 percent ad valorem on an imported article is the largest single rate on any product line in this file. Paragraph 2 states that approximately 53 percent of patented pharmaceutical products distributed domestically are produced outside the country and that only 15 percent of patented active pharmaceutical ingredients by volume are domestically produced for the United States market, so the proclamation's own findings place the bulk of the covered supply on the dutiable side of the border."
          },
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Rests on a national-security finding about foreign dependence for medicines and directs continued negotiation of agreements to address it.",
            "counts": "The trade reading is the proclamation's own: a national-security finding about foreign dependence for medicines, and a direction to keep negotiating agreements to address that dependence.",
            "rationale": "The action rests on the Secretary of Commerce's section 232 finding, recited in paragraph 1, that pharmaceuticals and associated active pharmaceutical ingredients are being imported in such quantities and under such circumstances as to threaten to impair the national security of the United States, and clause (1) directs continued negotiation of agreements under 19 U.S.C. 1862(c)(3)(A)(i) to address that threatened impairment."
          },
          {
            "issueKey": "cost_living",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 70,
            "plain": "Put a border charge on imported patented medicines, raising the cost of health care — named in the day-one affordability directive as one of the four costs every agency was told to bring down.",
            "counts": "Health care is one of the four costs the affordability directive named outright, and this proclamation puts a border charge on imported patented medicines. Generics, biosimilars and a list of specialty therapies are exempt, which is why this reading is a secondary one.",
            "rationale": "The stated position on this chip is the day-one directive to lower the cost of housing, health care, energy and consumer goods. This proclamation imposes a duty of one hundred percent on imported patented and branded medicines and their listed ingredients, with lower rates for named countries and for firms whose onshoring plans are approved, and its own findings place the bulk of covered supply outside the country. Generics, biosimilars and a list of specialty therapies are exempt, which is one reason it is filed below the weight of the primary mapping. Added in wave 12 as a secondary mapping because the primary reading of this document is the drug-pricing one already on this row; the cost_living mapping records the separate tension with the broader affordability directive, which names health care by name."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2026-04-09",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Proclamation 11020 document record, 91 FR 18183",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/04/09/2026-06956/adjusting-imports-of-pharmaceuticals-and-pharmaceutical-ingredients-into-the-united-states",
            "note": "The register's disposition record for this proclamation carries no revocation, amendment or supersession, so it stands as published. Clause (3)(b) provides on its own terms that the 20 percent rate rises to 100 percent on April 2, 2030, and clause (3)(c) provides that the United Kingdom rate reduces to zero to the extent required by any future pricing agreement; this row asserts nothing about either future date. This is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14402",
        "executiveOrderNumber": 14402,
        "title": "Promoting Efficiency, Accountability, and Performance in Federal Contracting",
        "actedAt": "2026-04-30",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2026/05/05/2026-08900/promoting-efficiency-accountability-and-performance-in-federal-contracting",
        "sourceLabel": "Federal Register — Executive Order 14402, 91 FR 24325",
        "frCitation": "91 FR 24325",
        "frDocumentNumber": "2026-08900",
        "publishedAt": "2026-05-05",
        "issues": [
          {
            "issueKey": "cut_spending",
            "direction": "advances",
            "isPrimary": true,
            "weight": 75,
            "plain": "Made fixed-price contracts the default across federal procurement, and required written justification — plus the agency head's approval above set dollar thresholds — for anything else.",
            "counts": "Procurement is where a large share of federal money is obligated, and the review behind this order found roughly $120 billion on cost-reimbursement consulting contracts alone. Making fixed-price the default is aimed at that outflow.",
            "rationale": "Section 2(a) directs executive branch departments and agencies, so far as applicable law allows, to utilize fixed-price contracts in procurement, making them the default rather than the exception. Section 2(b)(i) requires a contracting officer to justify any non-fixed-price contract in writing to the agency head, and section 2(b)(ii) requires the agency head's written approval where the non-fixed-price value exceeds 100 million dollars for a Department of War contract, 35 million for the National Aeronautics and Space Administration, 25 million for the Department of Homeland Security and 10 million for any other agency. Section 1 gives as the reason a review of Fiscal Year 2024 spending that identified approximately 120 billion dollars obligated on cost-reimbursement consulting contracts alone."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2026-05-05",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14402 document record, 91 FR 24325",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/05/05/2026-08900/promoting-efficiency-accountability-and-performance-in-federal-contracting",
            "note": "The register's disposition record for this order carries no revocation, amendment or supersession, so it stands as published. This is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14406",
        "executiveOrderNumber": 14406,
        "title": "Restoring Integrity to America's Financial System",
        "actedAt": "2026-05-19",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2026/05/22/2026-10400/restoring-integrity-to-americas-financial-system",
        "sourceLabel": "Federal Register — Executive Order 14406, 91 FR 30479",
        "frCitation": "91 FR 30479",
        "frDocumentNumber": "2026-10400",
        "publishedAt": "2026-05-22",
        "issues": [
          {
            "issueKey": "border_security",
            "direction": "advances",
            "isPrimary": true,
            "weight": 70,
            "plain": "Ordered Treasury to issue a formal advisory telling banks what to watch for when accounts or credit are obtained without lawful status or work authorization, and to change Bank Secrecy Act rules so institutions may ask.",
            "rationale": "Section 3(a) directs the Secretary of the Treasury, within 60 days, to issue a formal Advisory to financial institutions describing red flags associated with exploitation of the United States financial system by non-work authorized populations and their employers, including payroll tax evasion and the use of an individual taxpayer identification number to obtain credit products or open depository accounts where the applicant lacks verified lawful immigration status. Section 3(b)(ii) directs proposed changes to Bank Secrecy Act implementing regulations so that institutions retain authority to obtain information relevant to whether account holders possess lawful immigration status and employment authorization."
          },
          {
            "issueKey": "immig_fentanyl",
            "direction": "advances",
            "isPrimary": false,
            "weight": 65,
            "plain": "Aims the same advisory at small cross-border transfers tied to cartel fentanyl money and at the financial signatures of labor trafficking.",
            "counts": "The order's subject is the financial system; this issue is about the fentanyl trade's money. The advisory is aimed at small cross-border transfers tied to cartel proceeds and at the financial signatures of labor trafficking.",
            "rationale": "Section 1 gives as a reason for the order that low-dollar cross-border funds transfers have been used to facilitate or commit terrorist financing, narcotics trafficking and human trafficking, and that financial trend analyses have uncovered hubs of fentanyl-related financial activity in the United States related to Mexico-based cartels. Section 3(a)(v) directs the Advisory to describe financial activity indicative of labor trafficking or forced labor as defined in 18 U.S.C. 1589."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2026-05-22",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14406 document record, 91 FR 30479",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/05/22/2026-10400/restoring-integrity-to-americas-financial-system",
            "note": "The register's disposition record for this order carries no revocation, amendment or supersession, so it stands as published. The order directs proposed regulatory changes on 60-, 90- and 180-day clocks; whether any of those proposals has been adopted is a separate question this row does not reach. This is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14410",
        "executiveOrderNumber": 14410,
        "title": "Implementing Schedule Policy/Career in the Excepted Service",
        "actedAt": "2026-06-03",
        "publishedAt": "2026-06-10",
        "term": "47",
        "frCitation": "91 FR 34893",
        "frDocumentNumber": "2026-11594",
        "sourceUrl": "https://www.federalregister.gov/documents/2026/06/10/2026-11594/implementing-schedule-policycareer-in-the-excepted-service",
        "sourceLabel": "Federal Register — Executive Order 14410, 91 FR 34893",
        "issues": [
          {
            "issueKey": "civil_service_control",
            "direction": "advances",
            "isPrimary": true,
            "weight": 95,
            "plain": "Moved the career positions named in its appendix into Schedule Policy/Career, gave agencies seven days to notify the employees, and removed the trial-period and pay-protection rules attached to those posts. This is the order that carried the reclassification out.",
            "rationale": "Section 5 is the operative part. Subsection (a) determines that the positions set forth in the Appendix have a confidential, policy-determining, policy-making or policy-advocating character and that it is necessary and warranted by conditions of good administration to except them from the competitive service; subsection (b) places those positions in Schedule Policy/Career; subsection (c) gives each agency head seven days to notify the officers and employees encumbering them and to conform agency records and practices. The Appendix runs from page 34895 to page 35124 of the published document. Section 2 amends the Civil Service Rules to carry the transfer: Rule I, so that an employee in the competitive service with competitive status when the position is first listed under Schedule Policy/Career is in the excepted service but retains that status; Rule XI, so that individuals appointed to positions in Schedule C, Schedule E, Schedule Policy/Career and Schedule G are not subject to trial periods; and 5 CFR 550.704(b), by adding a new subparagraph (6) reaching an employee who occupies a Schedule Policy/Career position where the agency identifies unacceptable performance or misconduct as the basis for separation in a written notice. Section 3(a) further amends Executive Order 13957 as amended by Executive Order 14171. Section 4 directs each agency with Schedule Policy/Career employees to set aside a separate bonus pool."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2026-06-10",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14410 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/06/10/2026-11594/implementing-schedule-policycareer-in-the-excepted-service",
            "note": "Signed June 3, 2026 and published June 10, 2026 at 91 FR 34893. The disposition note on the register's own record for this document reads 'Amends: EO 13562, December 27, 2010; EO 13957, October 21, 2020; EO 14171, January 20, 2025; EO 14217, February 19, 2025' — it names what this order changed and records nothing done to it in return. This is a statement about the register's record of presidential action and is not a statement about any challenge to the order."
          },
          {
            "status": "challenged_unverified",
            "effectiveAt": "2026-06-17",
            "authority": "Challenge pending — U.S. District Court for the District of Columbia (National Treasury Employees Union v. Trump, No. 1:25-cv-00170-JMC)",
            "basis": "pending_litigation",
            "sourceLabel": "D.D.C. — National Treasury Employees Union v. Trump, No. 1:25-cv-00170-JMC, Amended Complaint for Declaratory and Injunctive Relief (ECF 30, filed June 17, 2026)",
            "sourceUrl": "https://storage.courtlistener.com/recap/gov.uscourts.dcd.276604/gov.uscourts.dcd.276604.30.0.pdf",
            "caseUrl": "https://www.courtlistener.com/docket/69560537/national-treasury-employees-union-v-trump/",
            "note": "THE CURRENT STANDING, fourteen days after the order was signed. The amended complaint, read in full in this pass, was filed two weeks after this document issued and exists in its amended form because of it: paragraph 3 reads 'The President issued another Executive Order on June 3, 2026, which immediately placed thousands of positions (affecting approximately 8000 employees) into Schedule Policy/Career and directed agencies to notify affected employees within seven days. Exec. Order No. 14,410, Implementing Schedule Policy/Career in the Excepted Service (Implementing Policy/Career Order) (91 Fed. Reg. 34893) (June 3, 2026)'. Counts 1 and 2 name 'the Implementing Policy/Career Order' alongside the 2025 order and ask the court to hold both unlawful and ultra vires. The docket, No. 1:25-cv-00170-JMC in the District of Columbia, is not terminated and its newest entry when read here was dated August 6, 2026; it carries no ruling on this order, and a search of published opinions for Schedule Policy/Career returned no ruling either. So no court has stopped this order and no court has upheld it. Filing it as in force would have been the easier call and the wrong one: the challenge was already on file when this pass read the register. The absence of a ruling is what this pass searched for and did not find, which is not a guarantee that none exists."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14411",
        "executiveOrderNumber": 14411,
        "title": "Strengthening Customs Enforcement",
        "actedAt": "2026-06-03",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2026/06/10/2026-11595/strengthening-customs-enforcement",
        "sourceLabel": "Federal Register — Executive Order 14411, 91 FR 35125",
        "frCitation": "91 FR 35125",
        "frDocumentNumber": "2026-11595",
        "publishedAt": "2026-06-10",
        "issues": [
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": true,
            "weight": 70,
            "plain": "Ordered Homeland Security to require importers of record to hold domestic assets or larger bonds and disclose beneficial ownership, and to bar foreign importers from filing informal entries.",
            "rationale": "Section 2(a) directs the Secretary of Homeland Security, within 180 days, to revise importer eligibility regulations to require that an importer of record maintain a minimum level of tangible domestic assets or bonding as determined by U.S. Customs and Border Protection, to increase the minimum required bond coverage, and to require additional identification data including ownership and beneficial ownership disclosures. Section 2(b)(i) directs the Secretary to prohibit a foreign importer of record from filing informal entry under regulations promulgated pursuant to 19 U.S.C. 1498."
          },
          {
            "issueKey": "tariffs_growth",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Tightens who may act as an importer of record so duties owed are actually collected — collection is what makes a tariff schedule bite.",
            "counts": "A tariff schedule only shelters domestic producers to the extent the duties are actually paid. This order tightens who may act as importer of record, naming undervaluation and duty avoidance as practices that disadvantage domestic businesses.",
            "rationale": "Section 1 gives as the purpose of the order that effective customs enforcement ensures importers of record are correctly identified and accountable for duties owed, and identifies undervaluing imports and avoiding payment of duties through various arrangements and schemes as forms of noncompliance that disadvantage domestic businesses."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2026-06-10",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14411 document record, 91 FR 35125",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/06/10/2026-11595/strengthening-customs-enforcement",
            "note": "The register's disposition record for this order carries no revocation, amendment or supersession, so it stands as published. The order's operative directions run on a 180-day clock to the Secretary of Homeland Security; whether the revised regulations have issued is a separate question this row does not reach. This is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Proclamation 11038",
        "title": "Declaration of Emergency and Authorization for Temporary Duty-Free Importation of Phosphate Fertilizer From Morocco",
        "actedAt": "2026-06-29",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2026/07/02/2026-13588/declaration-of-emergency-and-authorization-for-temporary-duty-free-importation-of-phosphate",
        "sourceLabel": "Federal Register — Proclamation 11038, 91 FR 40855",
        "frCitation": "91 FR 40855",
        "frDocumentNumber": "2026-13588",
        "publishedAt": "2026-07-02",
        "issues": [
          {
            "issueKey": "econ_trade",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 85,
            "plain": "Declared an emergency and let Moroccan phosphate fertilizer enter duty-free for up to eight months, waiving the countervailing duties that otherwise applied.",
            "counts": "Filed here as an exception to a trade posture rather than an extension of one: an emergency declaration letting Moroccan phosphate fertilizer enter duty-free for up to eight months, waiving the countervailing duties that otherwise applied.",
            "rationale": "Directs the Secretary of the Treasury and the Secretary of Commerce, under section 318 of the Tariff Act of 1930 (19 U.S.C. 1318(a)), to permit importation of phosphate fertilizers of the Kingdom of Morocco free of the collection of duties and of deposits of estimated duties under sections 1671, 1675 and 1677j of title 19 — the countervailing-duty provisions — for up to eight months or until the declared emergency terminates."
          },
          {
            "issueKey": "tariffs_growth",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 70,
            "plain": "Chose duty-free foreign supply as the answer to a fertilizer shortfall, on the finding that building domestic capacity would take time.",
            "counts": "Faced with a shortfall in a domestically produced good, this proclamation opens the border duty-free rather than putting the tariff to work behind domestic capacity — on its own finding that expanding that capacity would take time.",
            "rationale": "Paragraph 4 states that United States production of phosphate fertilizer is insufficient to support domestic agricultural food production after accounting for exports, and that although the Federal Government is working with the private sector to expand domestic fertilizer manufacturing capacity, \"those efforts will take time to increase the supply materially\" — so the interim answer chosen is duty-free foreign supply rather than the tariff."
          },
          {
            "issueKey": "tariffs_prices",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Waived a duty on a farm input during the spring application window, on the stated ground that supply-chain disruption was driving rapid price increases.",
            "counts": "The relief here is on a farm input rather than on anything bought off a shelf. It is filed on household prices because the proclamation's stated reason is rapid price increases in the supply chain behind domestic food production.",
            "rationale": "Paragraph 3 gives as the reason for the action persistent threats to the global fertilizer supply chain \"which create rapid price increases and procurement challenges\", and paragraph 2 ties the timing to the spring and summer application window, when the year's phosphate fertilizer goes onto the fields — relief from a duty, granted to keep an input cost down."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2026-07-02",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Proclamation 11038 document record, 91 FR 40855",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/07/02/2026-13588/declaration-of-emergency-and-authorization-for-temporary-duty-free-importation-of-phosphate",
            "note": "The register's disposition record for this proclamation carries no cross-references at all, so nothing has revoked, amended or superseded it and it stands as published. It is time-limited by its own paragraph (2), which runs the authorization until the earlier of eight months after June 29, 2026 or termination of the emergency it declares; that window had not closed when this row was written, and this row asserts nothing about what happens at its end. This is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Proclamation 11041",
        "title": "Regulatory Relief for Certain Stationary Sources To Promote American Chemical Manufacturing Security",
        "actedAt": "2026-07-09",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2026/07/16/2026-14452/regulatory-relief-for-certain-stationary-sources-to-promote-american-chemical-manufacturing-security",
        "sourceLabel": "Federal Register — Proclamation 11041, 91 FR 44719",
        "frCitation": "91 FR 44719",
        "frDocumentNumber": "2026-14452",
        "publishedAt": "2026-07-16",
        "issues": [
          {
            "issueKey": "climate_action",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 75,
            "plain": "Exempted the chemical plants named in its annex from the 2024 hazardous air pollutant standards for an additional two-year period past their compliance dates, leaving the older, looser limits in force for them.",
            "counts": "Air rules are where this issue meets industrial policy. The proclamation gives the chemical plants named in its annex two more years past their compliance dates, leaving the older, looser hazardous air pollutant limits in force for them.",
            "rationale": "The proclamation exempts stationary sources identified in Annex I from compliance with those aspects of the 2024 rule at 89 FR 42932 that were promulgated under section 112 of the Clean Air Act, 42 U.S.C. 7412, for a period of two years beyond the rule's relevant compliance dates, using the exemption power in section 112(i)(4). Its stated effect is that during each such two-year period those sources remain subject to the emissions and compliance obligations that applied under the standard as it existed before that rule."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2026-07-16",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Proclamation 11041 document record, 91 FR 44719",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/07/16/2026-14452/regulatory-relief-for-certain-stationary-sources-to-promote-american-chemical-manufacturing-security",
            "note": "The register's disposition record for this proclamation carries no revocation, amendment or supersession, so it stands as published. The exemption is time-limited by its own terms to two years beyond each affected compliance date, and this row asserts nothing about what happens at the end of that period. This is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Proclamation 11043",
        "title": "Modifying the Bears Ears National Monument",
        "actedAt": "2026-07-13",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2026/07/17/2026-14548/modifying-the-bears-ears-national-monument",
        "sourceLabel": "Federal Register — Proclamation 11043, 91 FR 45169",
        "frCitation": "91 FR 45169",
        "frDocumentNumber": "2026-14548",
        "publishedAt": "2026-07-17",
        "issues": [
          {
            "issueKey": "energy_production",
            "direction": "advances",
            "isPrimary": true,
            "weight": 65,
            "plain": "Cut roughly 1.24 million acres from Bears Ears National Monument, citing the need to reduce reliance on foreign sources of resources found inside the old boundary.",
            "rationale": "Among the findings recited before the operative clause is that the need to reduce the Nation's reliance on foreign sources of several resources vital to economic and national security, including resources located within the historic and current boundaries of the Monument, is greater than it was in 2017, and that this further necessitates the exclusion of lands retained within the Monument by Proclamation 9681. The operative clause then excludes approximately 1,238,904 acres and leaves reserved federal lands of approximately 121,096 acres in the Indian Creek Unit and the Shash Jaa Unit."
          },
          {
            "issueKey": "lands_energy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Shrinking the monument returns that federal acreage to the general land rules, subject to valid existing rights, rather than monument protection.",
            "counts": "Monument boundaries are the proclamation's subject; this issue is about what may be developed on federal land. Shrinking the monument returns that acreage to the general land rules, subject to valid existing rights.",
            "rationale": "The proclamation acts under section 320301 of title 54, United States Code, to modify the boundaries of the Bears Ears National Monument, and provides that any lands reserved by Proclamations 9558, 9681 or 10285 that fall outside the boundaries on the accompanying map are excluded from the Monument, with the exclusion taking effect at 9:00 a.m. eastern daylight time on the date 60 days after the proclamation, subject to valid existing rights and the provisions of existing withdrawals."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2026-07-17",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Proclamation 11043 document record, 91 FR 45169",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/07/17/2026-14548/modifying-the-bears-ears-national-monument",
            "note": "The register's disposition record for this proclamation carries no revocation, amendment or supersession, so it stands as published. The exclusion takes effect by the proclamation's own terms 60 days after July 13, 2026, subject to valid existing rights, the provisions of existing withdrawals and the requirements of applicable law. This is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14418",
        "executiveOrderNumber": 14418,
        "title": "Continuing To Protect the Meaning and Value of American Citizenship",
        "actedAt": "2026-08-06",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2026/08/11/2026-16403/continuing-to-protect-the-meaning-and-value-of-american-citizenship",
        "sourceLabel": "Federal Register — Executive Order 14418, 91 FR 51991",
        "frCitation": "91 FR 51991",
        "frDocumentNumber": "2026-16403",
        "publishedAt": "2026-08-11",
        "issues": [
          {
            "issueKey": "birthright_citizenship",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directs federal agencies to stop issuing or accepting documents recognizing citizenship for a person born here to two noncitizen parents in four listed situations, among them a parent who is an alien enemy or a foreign government employee. It narrows who is treated as a citizen at birth.",
            "rationale": "Section 2 sets the policy that no executive department or agency shall issue documents recognizing United States citizenship to, or accept documents purporting to recognize it regarding, persons neither of whose parents is a citizen where any of four conditions applies: a parent is an alien enemy as defined in the order; a parent is a foreign government employee as defined in the order; a parent engaged in a commercial transaction to purchase or access birthright citizenship, including a transaction to ensure the mother is present in the United States to give birth or a transaction with a surrogate so present; or the person is born in a territory or territorial waters where citizenship is not conferred by federal statute. Section 3(a) directs the Secretary of State, the Attorney General, the Secretary of Homeland Security and the Commissioner of Social Security to ensure their regulations and policies align with the order, and section 3(b) directs all agency heads to issue public implementation guidance within 30 days."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2026-08-11",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14418 document record, 91 FR 51991",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/08/11/2026-16403/continuing-to-protect-the-meaning-and-value-of-american-citizenship",
            "note": "The register's disposition record for this order carries no revocation, amendment or supersession, so it stands as published. Published August 11, 2026, five days after signature. This is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14419",
        "executiveOrderNumber": 14419,
        "title": "Ending Birth Tourism",
        "actedAt": "2026-08-06",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2026/08/11/2026-16404/ending-birth-tourism",
        "sourceLabel": "Federal Register — Executive Order 14419, 91 FR 51993",
        "frCitation": "91 FR 51993",
        "frDocumentNumber": "2026-16404",
        "publishedAt": "2026-08-11",
        "issues": [
          {
            "issueKey": "birthright_citizenship",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 80,
            "plain": "Defines birth tourism — entering on a temporary visa in order to give birth on U.S. soil — and sets preventing it as the policy governing those visa classifications.",
            "rationale": "Section 3 defines birth tourism as the entry of a foreign national into the United States via a nonimmigrant visa for the purpose of giving birth on American soil, or any effort by a foreign national to facilitate such entry. Section 1 states the policy of preventing the exploitation of nonimmigrant visa classifications by persons engaging in birth tourism, on the ground that it enables foreign nationals to exploit temporary admission to obtain permanent immigration-related benefits."
          },
          {
            "issueKey": "border_security",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Delegates the President's entry-control power so State and Homeland Security can refuse or revoke visas, bar entry and act against the people and entities that arrange such travel.",
            "counts": "Immigration status is this order's primary file; this issue is about controlling entry. The delegation is what lands here — State and Homeland Security may refuse or revoke visas, bar entry, and act against the people and entities arranging such travel.",
            "rationale": "Section 2 delegates to the Secretary of State and the Secretary of Homeland Security the President's authority under section 215(a) of the Immigration and Nationality Act, 8 U.S.C. 1185(a), to the extent necessary to implement the order. Section 4(a) provides that action may include preventing entry or the granting of any visa or travel authorization to an alien entering or attempting to enter for the purpose of engaging in birth tourism, revoking the visa or travel authorization and permanently barring entry of such an alien, denial of entry to or removal of an alien who previously engaged or plans to engage in birth tourism, and action against entities or individuals inside or outside the United States responsible for facilitating it."
          },
          {
            "issueKey": "deportations",
            "direction": "advances",
            "isPrimary": false,
            "weight": 65,
            "plain": "Names removal among the tools available against a foreign national who engaged or plans to engage in birth tourism, with humanitarian and national-interest exemptions.",
            "counts": "Removal is one of the tools the order names, not its purpose. It is filed here because a foreign national who engaged or plans to engage in birth tourism is placed within reach of it, with humanitarian and national-interest exemptions.",
            "rationale": "Section 4(a) names removal among the actions the Secretaries may take within their respective discretion and authority, applying it to any alien who previously engaged or plans to engage in birth tourism. Section 5 provides that the Secretary of State or the Secretary of Homeland Security may exempt a foreign national from actions taken pursuant to the order on humanitarian grounds or where entry is in the national interest."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2026-08-11",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14419 document record, 91 FR 51993",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/08/11/2026-16404/ending-birth-tourism",
            "note": "The register's disposition record for this order carries no revocation, amendment or supersession, so it stands as published. Published August 11, 2026, five days after signature; it is the newest presidential document this pass placed on file. This is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "NSPM-2",
        "title": "Imposing Maximum Pressure on the Government of the Islamic Republic of Iran, Denying Iran All Paths to a Nuclear Weapon, and Countering Iran’s Malign Influence",
        "actedAt": "2025-02-04",
        "term": "47",
        "sourceUrl": "https://www.govinfo.gov/content/pkg/DCPD-202500223/html/DCPD-202500223.htm",
        "sourceLabel": "GovInfo — Daily Compilation of Presidential Documents, DCPD-202500223 (National Security Presidential Memorandum/NSPM-2)",
        "dcpdNumber": "DCPD-202500223",
        "issues": [
          {
            "issueKey": "iran_policy",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Ordered a maximum-pressure campaign on Iran: new sanctions and enforcement, rescinded waivers, a drive to cut Iran’s oil exports to zero, and a push for UN snapback.",
            "counts": "Iran is the memorandum’s whole subject. It is the second term’s opening instrument on Iran policy, and every section of it is addressed to the government of Iran.",
            "rationale": "Section 2 is headed Enacting Maximum Pressure on the Islamic Republic of Iran. It directs the Secretary of the Treasury to “immediately impose sanctions or appropriate enforcement remedies” on persons violating Iran-related sanctions and to review for modification or rescission any guidance giving Iran economic relief; the Secretary of State to “modify or rescind sanctions waivers” and to “drive Iran’s export of oil to zero”; and the Permanent Representative to the United Nations to “complete the snapback of international sanctions and restrictions on Iran.” Iran is the memorandum’s own subject. The key names a country, so no side is read on it; the direction field records the memorandum’s own act."
          }
        ],
        "status": [
          {
            "status": "published_dcpd",
            "effectiveAt": "2025-02-04",
            "authority": "Published by the Office of the Federal Register (GPO) in the Daily Compilation of Presidential Documents",
            "basis": "published_dcpd",
            "sourceLabel": "GovInfo — Daily Compilation of Presidential Documents, DCPD-202500223 (National Security Presidential Memorandum/NSPM-2)",
            "sourceUrl": "https://www.govinfo.gov/content/pkg/DCPD-202500223/html/DCPD-202500223.htm",
            "note": "Published in the Daily Compilation of Presidential Documents as DCPD-202500223, under the date February 4, 2025. The memorandum was not published in the Federal Register, so there is no register disposition record for it; this records that it was published and does not say it remains in force. This is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14382",
        "executiveOrderNumber": 14382,
        "title": "Addressing Threats to the United States by the Government of Iran",
        "actedAt": "2026-02-06",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2026/02/11/2026-02813/addressing-threats-to-the-united-states-by-the-government-of-iran",
        "sourceLabel": "Federal Register — Executive Order 14382, 91 FR 6493",
        "frCitation": "91 FR 6493",
        "frDocumentNumber": "2026-02813",
        "publishedAt": "2026-02-11",
        "issues": [
          {
            "issueKey": "iran_policy",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Found the Iran national emergency still in effect and authorized an added duty on imports from any country that buys goods or services from Iran.",
            "counts": "Iran is the order’s own subject: it rests on the Iran national emergency and aims its one new tool at countries that do business with Iran.",
            "rationale": "Section 1 finds that the national emergency declared in Executive Order 12957 “continues and that the actions and policies of the Government of Iran continue to pose an unusual and extraordinary threat,” and determines that it is necessary “to impose an additional ad valorem duty on imports of articles that are products of foreign countries that directly or indirectly purchase, import, or otherwise acquire any goods or services from Iran.” Section 2 sets out the procedure by which the Secretary of Commerce finds such a country and the Secretary of State decides the duty. Iran is the order’s own subject. The key names a country, so no side is read on it; the direction field records the order’s own act."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2026-02-11",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14382 document record, 91 FR 6493",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/02/11/2026-02813/addressing-threats-to-the-united-states-by-the-government-of-iran",
            "note": "Signed February 6, 2026 and published February 11, 2026 at 91 FR 6493. The register cross-references EO 14389 of February 20, 2026, which ended the added duties imposed under this order and left the Iran emergency and the order’s other actions in effect; no later document revokes the order itself. This describes the register’s record of presidential action and is not a statement about any challenge to the order."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Presidential Letter, DCPD-202500715",
        "title": "Letter to Congressional Leaders on United States Military Operations in Iran",
        "actedAt": "2025-06-23",
        "term": "47",
        "sourceUrl": "https://www.govinfo.gov/content/pkg/DCPD-202500715/html/DCPD-202500715.htm",
        "sourceLabel": "GovInfo — Daily Compilation of Presidential Documents, DCPD-202500715 (letter of June 23, 2025)",
        "dcpdNumber": "DCPD-202500715",
        "issues": [
          {
            "issueKey": "war_powers",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 85,
            "plain": "Reported to Congress a strike on three Iranian nuclear facilities that he had directed on his own constitutional authority, citing no congressional authorization.",
            "counts": "War powers asks who may commit the country to armed action. This letter reports the answer after the fact: the strike was ordered by the President and Congress was told two days later.",
            "rationale": "The letter states that “on the night of June 21, 2025, at my direction, United States forces conducted a precision strike against three nuclear facilities in Iran,” that “I acted pursuant to my constitutional authority as Commander in Chief and Chief Executive,” and that the report is provided “as part of my efforts to keep the Congress fully informed” under the War Powers Resolution (Public Law 93–148). It names no statute or authorization for the use of military force. Mapped opposes on the congressional war-power key because the letter reports hostilities begun on executive authority alone."
          },
          {
            "issueKey": "iran_policy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 80,
            "plain": "Reported the June 21, 2025 U.S. strike on three Iranian nuclear facilities, which he had ordered.",
            "counts": "The strike the letter reports was on Iran, against Iran’s nuclear program, so the report is an act about Iran as well as about war powers.",
            "rationale": "Iran is the letter’s own subject: it reports a strike “against three nuclear facilities in Iran used by the Government of the Islamic Republic of Iran for its nuclear weapons development program.” Filed alongside the war-powers row, not in place of it. The key names a country, so no side is read on it; the direction field records the letter’s own act."
          }
        ],
        "status": [
          {
            "status": "published_dcpd",
            "effectiveAt": "2025-06-23",
            "authority": "Published by the Office of the Federal Register (GPO) in the Daily Compilation of Presidential Documents",
            "basis": "published_dcpd",
            "sourceLabel": "GovInfo — Daily Compilation of Presidential Documents, DCPD-202500715 (letter of June 23, 2025)",
            "sourceUrl": "https://www.govinfo.gov/content/pkg/DCPD-202500715/html/DCPD-202500715.htm",
            "note": "Published in the Daily Compilation of Presidential Documents as DCPD-202500715, under the date June 23, 2025. A letter to congressional leaders is not published in the Federal Register, so there is no register disposition record for it; this records that it was published and does not say anything it reported remains in effect. This is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "signed_law",
        "documentId": "Public Law 115-118",
        "measureNumber": "S. 139",
        "congress": 115,
        "chamber": "senate",
        "title": "FISA Amendments Reauthorization Act of 2017",
        "actedAt": "2018-01-19",
        "term": "45",
        "sourceUrl": "https://www.congress.gov/bill/115th-congress/senate-bill/139",
        "sourceLabel": "Congress.gov — S. 139, 115th Congress",
        "issues": [
          {
            "issueKey": "privacy_rights",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 85,
            "plain": "Signed a six-year extension of the Section 702 surveillance authority. It required a court order only for some FBI reviews in criminal cases unrelated to national security, not for searches of Americans' communications generally.",
            "counts": "This issue is about limits on government surveillance of Americans. The law kept warrantless Section 702 searches running through 2023, which runs against those limits.",
            "rationale": "Section 201(a) amends section 403(b) of the FISA Amendments Act of 2008 by striking 'December 31, 2017' and inserting 'December 31, 2023', extending title VII of FISA, which holds section 702. Section 101 requires querying procedures and adds section 702(f)(2), under which the FBI may not access the contents of communications retrieved by a United States person query in 'a predicated criminal investigation ... that does not relate to the national security of the United States' unless the Foreign Intelligence Surveillance Court approves an application. Outside that narrow case no order is required, so the law extends warrantless querying of section 702 collection. Mapped opposes on the privacy key on the enrolled text's own terms."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2018-01-19",
            "authority": "Passed by Congress and signed by the President",
            "basis": "enacted_law_published",
            "sourceLabel": "GovInfo — Public Law 115-118, enrolled text as published by GPO",
            "sourceUrl": "https://www.govinfo.gov/content/pkg/PLAW-115publ118/html/PLAW-115publ118.htm",
            "note": "Enacted and published as Public Law 115-118, approved January 19, 2018. The December 31, 2023 date its section 201 set was later moved by subsequent laws extending title VII; this row is about the Act as published, which nothing on file repeals. This states that the law exists and stands as published; it is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Presidential Memorandum, 83 FR 7949",
        "title": "Application of the Definition of Machinegun to “Bump Fire” Stocks and Other Similar Devices",
        "actedAt": "2018-02-20",
        "term": "45",
        "sourceUrl": "https://www.federalregister.gov/documents/2018/02/23/2018-03868/application-of-the-definition-of-machinegun-to-bump-fire-stocks-and-other-similar-devices",
        "sourceLabel": "Federal Register — Presidential Memorandum of February 20, 2018, 83 FR 7949",
        "frCitation": "83 FR 7949",
        "frDocumentNumber": "2018-03868",
        "publishedAt": "2018-02-23",
        "issues": [
          {
            "issueKey": "gun_safety",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Directed the Justice Department to propose a rule banning bump stocks and every other device that turns a legal weapon into a machine gun.",
            "counts": "This issue is about stronger federal limits on dangerous firearms and accessories. A directed ban on bump stocks is exactly such a limit.",
            "rationale": "The memorandum directs the Department of Justice 'to dedicate all available resources to complete the review of the comments received, and, as expeditiously as possible, to propose for notice and comment a rule banning all devices that turn legal weapons into machineguns.' A directed ban on a class of firearm accessory advances stronger gun-safety law on the document's own words."
          },
          {
            "issueKey": "gun_rights",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 70,
            "plain": "The ban it ordered would make owning a bump stock illegal, which narrows what gun owners may lawfully possess.",
            "counts": "This issue is about what law-abiding owners may keep. A ban on a lawfully sold accessory takes one item off that list.",
            "rationale": "The same directive — a rule 'banning all devices that turn legal weapons into machineguns' — removes a category of lawfully purchased accessory from lawful possession. Filed as the secondary, opposing face of the same act rather than as a separate claim."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2018-02-23",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Presidential Memorandum of February 20, 2018 document record, 83 FR 7949",
            "sourceUrl": "https://www.federalregister.gov/documents/2018/02/23/2018-03868/application-of-the-definition-of-machinegun-to-bump-fire-stocks-and-other-similar-devices",
            "note": "Published February 23, 2018 at 83 FR 7949. The register's record for this memorandum carries no disposition note revoking or superseding it. The rule it directed is a separate Justice Department document and is not described by this row. This describes the memorandum's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14206",
        "executiveOrderNumber": 14206,
        "title": "Protecting Second Amendment Rights",
        "actedAt": "2025-02-07",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/12/2025-02636/protecting-second-amendment-rights",
        "sourceLabel": "Federal Register — Executive Order 14206, 90 FR 9503",
        "frCitation": "90 FR 9503",
        "frDocumentNumber": "2025-02636",
        "publishedAt": "2025-02-12",
        "issues": [
          {
            "issueKey": "gun_rights",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Declared that the right to keep and bear arms must not be infringed and ordered the Attorney General to review federal firearms rules and actions since 2021 for infringements.",
            "counts": "This issue is about protecting the right to own firearms from federal restriction. The order makes that protection its stated purpose and orders a hunt for restrictions to remove.",
            "rationale": "Section 1 states that 'the right to keep and bear arms must not be infringed.' Section 2(a) directs the Attorney General, within 30 days, to examine agency actions 'to assess any ongoing infringements of the Second Amendment rights of our citizens' and present a plan of action; section 2(b) names Justice Department and ATF firearms rules from January 2021 through January 2025, firearm classifications and the government's litigation positions among what must be reviewed."
          },
          {
            "issueKey": "gun_safety",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 60,
            "plain": "Put the firearms rules issued from 2021 through early 2025 under review for rollback, cutting against keeping those safety rules in place.",
            "counts": "This issue is about keeping federal gun-safety rules in force. The order puts the rules issued from 2021 through early 2025 up for rollback.",
            "rationale": "Section 2(b)(i) and (ii) direct review of 'All Presidential and agencies' actions from January 2021 through January 2025 that purport to promote safety but may have impinged on the Second Amendment rights' and of the Department of Justice and ATF firearms rules of that period, and section 3 directs a process to implement the resulting plan. Reduced weight because the order sets a review and a plan rather than revoking a rule itself."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-12",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14206 document record, 90 FR 9503",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/12/2025-02636/protecting-second-amendment-rights",
            "note": "Signed February 7, 2025 and published February 12, 2025 at 90 FR 9503. The register's record for this order carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This describes the order's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14214",
        "executiveOrderNumber": 14214,
        "title": "Keeping Education Accessible and Ending COVID-19 Vaccine Mandates in Schools",
        "actedAt": "2025-02-14",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/20/2025-02931/keeping-education-accessible-and-ending-covid-19-vaccine-mandates-in-schools",
        "sourceLabel": "Federal Register — Executive Order 14214, 90 FR 9949",
        "frCitation": "90 FR 9949",
        "frDocumentNumber": "2025-02931",
        "publishedAt": "2025-02-20",
        "issues": [
          {
            "issueKey": "medical_freedom",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Set a policy that discretionary federal money should not support schools or colleges that require students to be vaccinated against COVID-19, and ordered a plan to end those requirements.",
            "counts": "This issue is about personal choice over vaccine requirements. The order uses federal money against schools that require the COVID-19 shot.",
            "rationale": "Section 1 states the policy that 'discretionary Federal funds should not be used to directly or indirectly support or subsidize' an educational agency, school or institution of higher education 'that requires students to have received a COVID-19 vaccination to attend any in-person education program.' Section 3(b) directs the Secretary of Education, with the Secretary of Health and Human Services, to provide within 90 days 'a plan to end coercive COVID-19 school mandates.' A measure against a vaccine requirement advances personal choice over that requirement on the order's own words; it reaches COVID-19 vaccination only."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-20",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14214 document record, 90 FR 9949",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/20/2025-02931/keeping-education-accessible-and-ending-covid-19-vaccine-mandates-in-schools",
            "note": "Signed February 14, 2025 and published February 20, 2025 at 90 FR 9949. The register's record for this order carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This describes the order's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "signed_law",
        "documentId": "Public Law 119-87",
        "measureNumber": "S. 4465",
        "congress": 119,
        "chamber": "senate",
        "title": "To amend the FISA Amendments Act of 2008 to extend the authorities of title VII of the Foreign Intelligence Surveillance Act of 1978, and for other purposes",
        "actedAt": "2026-04-30",
        "term": "47",
        "sourceUrl": "https://www.congress.gov/bill/119th-congress/senate-bill/4465",
        "sourceLabel": "Congress.gov — S. 4465, 119th Congress",
        "issues": [
          {
            "issueKey": "privacy_rights",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 70,
            "plain": "Signed a short extension keeping the Section 702 surveillance authority running from April 30 to June 12, 2026, without adding new limits.",
            "rationale": "Section 1(a) amends section 403(b) of the FISA Amendments Act of 2008 by striking 'April 30, 2026' and inserting 'June 12, 2026', keeping title VII of FISA, which holds section 702, in force for six more weeks. The Act adds no querying or warrant limits. Weighted below the 2018 reauthorization because the extension runs six weeks rather than six years."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2026-04-30",
            "authority": "Passed by Congress and signed by the President",
            "basis": "enacted_law_published",
            "sourceLabel": "GovInfo — Public Law 119-87, enrolled text as published by GPO",
            "sourceUrl": "https://www.govinfo.gov/content/pkg/PLAW-119publ87/html/PLAW-119publ87.htm",
            "note": "Enacted and published as Public Law 119-87, approved April 30, 2026, at 140 Stat. 811. The extension date it set has its own terms; this row is about the Act as published, which nothing on file repeals. This states that the law exists and stands as published; it is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "vetoed_law",
        "documentId": "H.R. 185 (119th Congress)",
        "measureNumber": "H.R. 185",
        "congress": 119,
        "chamber": "house",
        "title": "Epstein Files Transparency Act II",
        "actedAt": "2026-12-16",
        "term": "47",
        "sourceUrl": "https://www.congress.gov/bill/119th-congress/house-bill/185",
        "sourceLabel": "Congress.gov — H.R. 185, 119th Congress",
        "issues": [
          {
            "issueKey": "epstein_files_transparency",
            "direction": "advances",
            "plain": "Vetoed the Epstein Files Transparency Act II, returning to Congress a bill letting state attorneys general, victims and lawmakers sue to enforce release of withheld Epstein records.",
            "counts": "The measure directly governs enforcement and public release of federal Jeffrey Epstein records, so returning it without approval belongs on this issue.",
            "rationale": "The direction recorded here describes the MEASURE, not the action taken against it. H.R. 185 amends the Epstein Files Transparency Act (Public Law 119-38) to let a State attorney general, district attorney or other authorized State officer, a victim, and a Member of Congress sue the Attorney General over withheld or redacted Epstein records, gives victims access to their own unredacted records, bars privilege claims as grounds to withhold, and sets penalties for officials who conceal or falsify records. Because the measure expands mandatory disclosure of the Epstein files, it advances this issue; the record engine inverts a blocking action so the veto itself reads against it."
          },
          {
            "issueKey": "gov_transparency",
            "direction": "advances",
            "plain": "Vetoed a bill empowering state attorneys general, victims and lawmakers to sue the Justice Department over withheld or improperly redacted records and barring privilege claims to hide them.",
            "counts": "Forcing the executive branch to release withheld federal records through judicial enforcement is the core subject of government transparency.",
            "rationale": "The direction recorded here describes the MEASURE, not the action taken against it. Section 2 of H.R. 185 creates a judicial enforcement mechanism allowing State attorneys general, victims, and Members of Congress to challenge withheld or redacted Department of Justice records and bars common-law privileges as grounds to withhold them. Because the measure compels executive-branch disclosure, it advances government transparency; the record engine inverts a blocking action so the veto itself reads against it."
          }
        ],
        "status": [
          {
            "status": "overridden",
            "effectiveAt": "2026-12-17",
            "authority": "The House of Representatives and the Senate, completing reconsideration under Article I, section 7, and enacting H.R. 185 over the President's objections",
            "basis": "congressional_action_record",
            "sourceLabel": "Congress.gov — H.R. 185 (119th Congress), All Actions (House Roll No. 379 and Senate Record No. 316)",
            "sourceUrl": "https://www.congress.gov/bill/119th-congress/house-bill/185/all-actions",
            "note": "BOTH CHAMBERS ACTED ON DECEMBER 17, 2026. The House of Representatives first passed H.R. 185 over the President's objections by 415 in favour and 5 against (Clerk of the House Roll No. 379), and the Senate completed reconsideration the same afternoon by 98 in favour and 1 against (Senate Record No. 316, two-thirds required, result: Veto Overridden), enacting the measure into law under Article I, section 7. The measure became Public Law 119-164 on December 17, 2026, as recorded by GovInfo's BILLSTATUS for H.R. 185. This states what Congress did with the returned bill and says nothing about any challenge to the veto or to the measure."
          }
        ]
      },
      {
        "actionClass": "signed_law",
        "documentId": "Public Law 119-38",
        "measureNumber": "H.R. 4405",
        "congress": 119,
        "chamber": "house",
        "title": "Epstein Files Transparency Act",
        "actedAt": "2025-11-19",
        "term": "47",
        "sourceUrl": "https://www.congress.gov/bill/119th-congress/house-bill/4405",
        "sourceLabel": "Congress.gov — H.R. 4405, 119th Congress",
        "issues": [
          {
            "issueKey": "epstein_files_transparency",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Signed the law requiring the Attorney General to make all unclassified Justice Department records on the Jeffrey Epstein investigation publicly available, searchable and downloadable, within 30 days.",
            "counts": "Compelling public release of the Epstein investigation records is the whole subject of this issue, and this is the law the issue is named for.",
            "rationale": "Public Law 119-38. The enrolled text, Sec. 2(a): \"Not later than 30 days after the date of enactment of this Act, the Attorney General shall ... make publicly available in a searchable and downloadable format all unclassified records\" relating to the Epstein investigation. This is the law the key's chip refers to, so signing it advances full release on the law's deadline.",
            "circularWithStance": true,
            "circularNote": "The epstein_files_transparency stance card on file cites this signing in its evidence line: \"Signed the Epstein Files Transparency Act in November 2025; the Justice Department later released more than 3 million pages with heavy redactions and missed the law's deadlines.\" A card whose evidence names this signing cannot also be tested by it, so the signing stands as record and coverage rather than as a scored test."
          },
          {
            "issueKey": "gov_transparency",
            "direction": "advances",
            "isPrimary": false,
            "weight": 80,
            "plain": "Signed the law requiring the Justice Department to publish all unclassified records on the Epstein investigation and prosecution, including flight logs and the officials named, and to report to Congress on what it released, withheld and redacted.",
            "counts": "Forcing the executive branch to publish federal records it had withheld is government transparency.",
            "rationale": "Requires the Department of Justice to publish, in a searchable and downloadable format, all unclassified records relating to the investigation and prosecution of Jeffrey Epstein — including materials relating to Ghislaine Maxwell, flight logs and travel records, and the individuals named or referenced, government officials among them — and to report to Congress within 15 days the categories released and withheld, a summary of redactions, and a list of the government officials and politically exposed individuals named. Signing it compels disclosure the executive branch had withheld."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-11-19",
            "authority": "Passed by Congress and signed by the President",
            "basis": "enacted_law_published",
            "sourceLabel": "GovInfo — Public Law 119-38, enrolled text as published by GPO",
            "sourceUrl": "https://www.govinfo.gov/content/pkg/PLAW-119publ38/html/PLAW-119publ38.htm",
            "note": "Enacted and published as Public Law 119-38, approved November 19, 2025. Nothing on file repeals it. This states that the law exists and stands as published; it is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14224",
        "executiveOrderNumber": 14224,
        "title": "Designating English as the Official Language of the United States",
        "actedAt": "2025-03-01",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/06/2025-03694/designating-english-as-the-official-language-of-the-united-states",
        "sourceLabel": "Federal Register — Executive Order 14224, 90 FR 11363",
        "frCitation": "90 FR 11363",
        "frDocumentNumber": "2025-03694",
        "publishedAt": "2025-03-06",
        "issues": [
          {
            "issueKey": "english_official_language",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Designated English as the official language of the United States.",
            "counts": "This issue is about making English the official language of the United States, which is the order's stated purpose.",
            "rationale": "Section 1 states that 'it is in America's best interest for the Federal Government to designate one—and only one—official language' and concludes, 'Accordingly, this order designates English as the official language of the United States.' Section 3 carries out the designation and revokes Executive Order 13166."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-06",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14224 document record, 90 FR 11363",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/06/2025-03694/designating-english-as-the-official-language-of-the-united-states",
            "note": "Signed March 1, 2025 and published March 6, 2025 at 90 FR 11363. The register's record for this order carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This describes the order's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14201",
        "executiveOrderNumber": 14201,
        "title": "Keeping Men Out of Women's Sports",
        "actedAt": "2025-02-05",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/11/2025-02513/keeping-men-out-of-womens-sports",
        "sourceLabel": "Federal Register — Executive Order 14201, 90 FR 9279",
        "frCitation": "90 FR 9279",
        "frDocumentNumber": "2025-02513",
        "publishedAt": "2025-02-11",
        "issues": [
          {
            "issueKey": "trans_athletes",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 90,
            "plain": "Made it federal policy to oppose participation by athletes born male in women's sports and to pull federal funds from programs that allow it.",
            "counts": "This issue is about letting transgender athletes compete on teams that match their gender identity. The order sets the opposite policy for women's sports.",
            "rationale": "Section 1 states: 'it is the policy of the United States to rescind all funds from educational programs that deprive women and girls of fair athletic opportunities' and 'It shall also be the policy of the United States to oppose male competitive participation in women's sports more broadly.' Section 3 directs the Secretary of Education to enforce that policy under Title IX, and section 4 addresses sport governing bodies."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-11",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14201 document record, 90 FR 9279",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/11/2025-02513/keeping-men-out-of-womens-sports",
            "note": "Signed February 5, 2025 and published February 11, 2025 at 90 FR 9279. The register's record for this order carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This describes the order's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14216",
        "executiveOrderNumber": 14216,
        "title": "Expanding Access to In Vitro Fertilization",
        "actedAt": "2025-02-18",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/24/2025-03064/expanding-access-to-in-vitro-fertilization",
        "sourceLabel": "Federal Register — Executive Order 14216, 90 FR 10451",
        "frCitation": "90 FR 10451",
        "frDocumentNumber": "2025-03064",
        "publishedAt": "2025-02-24",
        "issues": [
          {
            "issueKey": "ivf_access",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Set a policy of reliable access to IVF and directed recommendations to lower its cost and ease barriers to treatment.",
            "counts": "This issue is about protecting access to IVF and helping families afford it, which is the policy the order states.",
            "rationale": "Section 1 states: 'it is the policy of my Administration to ensure reliable access to IVF treatment, including by easing unnecessary statutory or regulatory burdens to make IVF treatment drastically more affordable.' Section 2 directs the Assistant to the President for Domestic Policy to submit recommendations within 90 days."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-24",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14216 document record, 90 FR 10451",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/24/2025-03064/expanding-access-to-in-vitro-fertilization",
            "note": "Signed February 18, 2025 and published February 24, 2025 at 90 FR 10451. The register's record for this order carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This describes the order's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14291",
        "executiveOrderNumber": 14291,
        "title": "Establishment of the Religious Liberty Commission",
        "actedAt": "2025-05-01",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/05/07/2025-08134/establishment-of-the-religious-liberty-commission",
        "sourceLabel": "Federal Register — Executive Order 14291, 90 FR 19417",
        "frCitation": "90 FR 19417",
        "frDocumentNumber": "2025-08134",
        "publishedAt": "2025-05-07",
        "issues": [
          {
            "issueKey": "religious_liberty",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Established a Religious Liberty Commission and made vigorous enforcement of federal religious-liberty protections executive-branch policy.",
            "counts": "This issue is about protecting religious freedom and conscience rights, which the order names as its policy.",
            "rationale": "Section 1 states: 'It shall be the policy of the executive branch to vigorously enforce the historic and robust protections for religious liberty enshrined in Federal law.' Section 2 establishes the Religious Liberty Commission. Weight is reduced because the commission advises rather than itself changing a legal protection."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-05-07",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14291 document record, 90 FR 19417",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/05/07/2025-08134/establishment-of-the-religious-liberty-commission",
            "note": "Signed May 1, 2025 and published May 7, 2025 at 90 FR 19417. The register's record for this order carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This describes the order's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14192",
        "executiveOrderNumber": 14192,
        "title": "Unleashing Prosperity Through Deregulation",
        "actedAt": "2025-01-31",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/06/2025-02345/unleashing-prosperity-through-deregulation",
        "sourceLabel": "Federal Register — Executive Order 14192, 90 FR 9065",
        "frCitation": "90 FR 9065",
        "frDocumentNumber": "2025-02345",
        "publishedAt": "2025-02-06",
        "issues": [
          {
            "issueKey": "gov_regulation",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Set a policy of significantly reducing the cost of complying with federal regulations and required at least 10 prior regulations to be identified for elimination for each new one issued.",
            "counts": "This issue is about cutting the number and cost of federal regulations, which is the order's stated policy.",
            "rationale": "Section 1 states: 'It is the policy of my Administration to significantly reduce the private expenditures required to comply with Federal regulations' and 'for each new regulation issued, at least 10 prior regulations be identified for elimination.'"
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-06",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14192 document record, 90 FR 9065",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/06/2025-02345/unleashing-prosperity-through-deregulation",
            "note": "Signed January 31, 2025 and published February 6, 2025 at 90 FR 9065. The register's record for this order carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This describes the order's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14302",
        "executiveOrderNumber": 14302,
        "title": "Reinvigorating the Nuclear Industrial Base",
        "actedAt": "2025-05-23",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/05/29/2025-09801/reinvigorating-the-nuclear-industrial-base",
        "sourceLabel": "Federal Register — Executive Order 14302, 90 FR 22595",
        "frCitation": "90 FR 22595",
        "frDocumentNumber": "2025-09801",
        "publishedAt": "2025-05-29",
        "issues": [
          {
            "issueKey": "nuclear_power",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed action to rebuild the nuclear energy industrial base, including fuel supply, faster licensing of advanced reactors, and restarting or building nuclear plants.",
            "counts": "This issue is about building more nuclear power plants, including new reactors, which the order sets out to accelerate.",
            "rationale": "Section 1 states: 'Swift and decisive action is required to jumpstart America's nuclear energy industrial base' including 'improving the efficiency with which advanced nuclear reactors are licensed.' Section 4 addresses funding for restart, completion, uprate, or construction of nuclear plants."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-05-29",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14302 document record, 90 FR 22595",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/05/29/2025-09801/reinvigorating-the-nuclear-industrial-base",
            "note": "Signed May 23, 2025 and published May 29, 2025 at 90 FR 22595. The register's record for this order carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This describes the order's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14288",
        "executiveOrderNumber": 14288,
        "title": "Strengthening and Unleashing America's Law Enforcement To Pursue Criminals and Protect Innocent Citizens",
        "actedAt": "2025-04-28",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/05/02/2025-07790/strengthening-and-unleashing-americas-law-enforcement-to-pursue-criminals-and-protect-innocent",
        "sourceLabel": "Federal Register — Executive Order 14288, 90 FR 18765",
        "frCitation": "90 FR 18765",
        "frDocumentNumber": "2025-07790",
        "publishedAt": "2025-05-02",
        "issues": [
          {
            "issueKey": "back_police",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed support for state and local police, including training, pay and benefits, legal protections for officers, and enhanced sentences for crimes against officers.",
            "counts": "This issue is about backing police and tougher penalties for violent crime, which the order directs.",
            "rationale": "Section 1 says the Administration will 'protect and defend law enforcement officers wrongly accused and abused by State or local officials; and surge resources to officers in need.' Section 3 directs best practices to aggressively police communities, expanded training, increased pay and benefits, stronger legal protections, and enhanced sentences for crimes against law enforcement officers."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-05-02",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14288 document record, 90 FR 18765",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/05/02/2025-07790/strengthening-and-unleashing-americas-law-enforcement-to-pursue-criminals-and-protect-innocent",
            "note": "Signed April 28, 2025 and published May 2, 2025 at 90 FR 18765. The register's record for this order carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This describes the order's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14296",
        "executiveOrderNumber": 14296,
        "title": "Keeping Promises to Veterans and Establishing a National Center for Warrior Independence",
        "actedAt": "2025-05-09",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/05/14/2025-08683/keeping-promises-to-veterans-and-establishing-a-national-center-for-warrior-independence",
        "sourceLabel": "Federal Register — Executive Order 14296, 90 FR 20369",
        "frCitation": "90 FR 20369",
        "frDocumentNumber": "2025-08683",
        "publishedAt": "2025-05-14",
        "issues": [
          {
            "issueKey": "veterans",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed a National Center for Warrior Independence for homeless veterans, housing vouchers, and steps to improve veterans' care, benefits, and services.",
            "counts": "This issue is about delivering better healthcare, benefits, and support for veterans, including homeless veterans.",
            "rationale": "Section 2 directs the Secretary of Veterans Affairs to designate a National Center for Warrior Independence on the West Los Angeles VA Campus where homeless veterans 'can seek and receive the care, benefits, and services to which they are entitled.' Section 3 directs housing vouchers for homeless veterans, and section 5 directs steps to improve care, benefits, and services, including a plan to reduce appointment wait times."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-05-14",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14296 document record, 90 FR 20369",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/05/14/2025-08683/keeping-promises-to-veterans-and-establishing-a-national-center-for-warrior-independence",
            "note": "Signed May 9, 2025 and published May 14, 2025 at 90 FR 20369. The register's record for this order carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This describes the order's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13771",
        "executiveOrderNumber": 13771,
        "title": "Reducing Regulation and Controlling Regulatory Costs",
        "actedAt": "2017-01-30",
        "publishedAt": "2017-02-03",
        "term": "45",
        "frCitation": "82 FR 9339",
        "frDocumentNumber": "2017-02451",
        "sourceUrl": "https://www.federalregister.gov/documents/2017/02/03/2017-02451/reducing-regulation-and-controlling-regulatory-costs",
        "sourceLabel": "Federal Register — Executive Order 13771, 82 FR 9339",
        "issues": [
          {
            "issueKey": "gov_regulation",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Ordered that for every one new regulation issued, at least two prior regulations be identified for elimination, and capped the cost of new regulations.",
            "rationale": "Section 1 states that 'for every one new regulation issued, at least two prior regulations be identified for elimination'. Section 2(a) directs that whenever an agency promulgates a new regulation, 'it shall identify at least two existing regulations to be repealed.' That is the two-for-one deregulation rule this key records."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2017-02-03",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13771 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/02/03/2017-02451/reducing-regulation-and-controlling-regulatory-costs",
            "note": "Signed January 30, 2017 and published February 3, 2017 at 82 FR 9339. The register's record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13768",
        "executiveOrderNumber": 13768,
        "title": "Enhancing Public Safety in the Interior of the United States",
        "actedAt": "2017-01-25",
        "publishedAt": "2017-01-30",
        "term": "45",
        "frCitation": "82 FR 8799",
        "frDocumentNumber": "2017-02102",
        "sourceUrl": "https://www.federalregister.gov/documents/2017/01/30/2017-02102/enhancing-public-safety-in-the-interior-of-the-united-states",
        "sourceLabel": "Federal Register — Executive Order 13768, 82 FR 8799",
        "issues": [
          {
            "issueKey": "sanctuary_cities",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed that jurisdictions that do not comply with federal immigration law not receive federal funds, except as mandated by law, and widened interior immigration enforcement.",
            "rationale": "Section 1 says 'Sanctuary jurisdictions across the United States willfully violate Federal law in an attempt to shield aliens from removal from the United States.' Section 2(c) makes it policy to 'Ensure that jurisdictions that fail to comply with applicable Federal law do not receive Federal funds, except as mandated by law.' Cutting funds to sanctuary jurisdictions is what this key records."
          },
          {
            "issueKey": "deportations",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Directed interior enforcement of the immigration laws against all removable aliens.",
            "rationale": "Section 2(a) makes it policy to 'Ensure the faithful execution of the immigration laws of the United States, including the INA, against all removable aliens.' Enforcing removal against removable aliens is the interior-enforcement direction this key records."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2017-01-30",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13768 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/01/30/2017-02102/enhancing-public-safety-in-the-interior-of-the-united-states",
            "note": "Signed January 25, 2017 and published January 30, 2017 at 82 FR 8799. In force as published on the register's own disposition record until the later revocation recorded in the next row. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          },
          {
            "status": "rescinded",
            "effectiveAt": "2021-01-20",
            "authority": "Executive Order 13993 of January 20, 2021, signed by the succeeding President",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13768 document record, disposition notes",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/01/30/2017-02102/enhancing-public-safety-in-the-interior-of-the-united-states",
            "note": "The disposition note on the register's own record for this document reads: 'Revoked by: EO 13993 of January 20, 2021'. The document no longer stands. Revocation by a later President is a presidential act, so this row is not a statement about any challenge to the document and no court is claimed to have reached it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13795",
        "executiveOrderNumber": 13795,
        "title": "Implementing an America-First Offshore Energy Strategy",
        "actedAt": "2017-04-28",
        "publishedAt": "2017-05-03",
        "term": "45",
        "frCitation": "82 FR 20815",
        "frDocumentNumber": "2017-09087",
        "sourceUrl": "https://www.federalregister.gov/documents/2017/05/03/2017-09087/implementing-an-america-first-offshore-energy-strategy",
        "sourceLabel": "Federal Register — Executive Order 13795, 82 FR 20815",
        "issues": [
          {
            "issueKey": "offshore_drilling",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Made it policy to encourage energy exploration and production on the Outer Continental Shelf and directed a review of offshore leasing.",
            "rationale": "Section 2 states: 'It shall be the policy of the United States to encourage energy exploration and production, including on the Outer Continental Shelf.' Opening more offshore waters to leasing and drilling is what this key records."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2017-05-03",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13795 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/05/03/2017-09087/implementing-an-america-first-offshore-energy-strategy",
            "note": "Signed April 28, 2017 and published May 3, 2017 at 82 FR 20815. In force as published on the register's own disposition record until the later revocation recorded in the next row. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          },
          {
            "status": "rescinded",
            "effectiveAt": "2021-01-20",
            "authority": "Executive Order 13990 of January 20, 2021, signed by the succeeding President",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13795 document record, disposition notes",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/05/03/2017-09087/implementing-an-america-first-offshore-energy-strategy",
            "note": "The disposition note on the register's own record for this document reads: 'Revokes: EO 13754, December 9, 2016; Revoked by: EO 13990, January 20, 2021'. The document no longer stands. Revocation by a later President is a presidential act, so this row is not a statement about any challenge to the document and no court is claimed to have reached it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13798",
        "executiveOrderNumber": 13798,
        "title": "Promoting Free Speech and Religious Liberty",
        "actedAt": "2017-05-04",
        "publishedAt": "2017-05-09",
        "term": "45",
        "frCitation": "82 FR 21675",
        "frDocumentNumber": "2017-09574",
        "sourceUrl": "https://www.federalregister.gov/documents/2017/05/09/2017-09574/promoting-free-speech-and-religious-liberty",
        "sourceLabel": "Federal Register — Executive Order 13798, 82 FR 21675",
        "issues": [
          {
            "issueKey": "religious_liberty",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Made it executive-branch policy to vigorously enforce federal protections for religious freedom.",
            "rationale": "Section 1 states: 'It shall be the policy of the executive branch to vigorously enforce Federal law's robust protections for religious freedom.' Section 2 directs agencies to respect and protect religious and political speech."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2017-05-09",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13798 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/05/09/2017-09574/promoting-free-speech-and-religious-liberty",
            "note": "Signed May 4, 2017 and published May 9, 2017 at 82 FR 21675. The register's record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13793",
        "executiveOrderNumber": 13793,
        "title": "Improving Accountability and Whistleblower Protection at the Department of Veterans Affairs",
        "actedAt": "2017-04-27",
        "publishedAt": "2017-05-02",
        "term": "45",
        "frCitation": "82 FR 20539",
        "frDocumentNumber": "2017-08990",
        "sourceUrl": "https://www.federalregister.gov/documents/2017/05/02/2017-08990/improving-accountability-and-whistleblower-protection-at-the-department-of-veterans-affairs",
        "sourceLabel": "Federal Register — Executive Order 13793, 82 FR 20539",
        "issues": [
          {
            "issueKey": "veterans",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed the Department of Veterans Affairs to establish an Office of Accountability and Whistleblower Protection.",
            "rationale": "Section 1 says the order 'is intended to improve accountability and whistleblower protection at the Department of Veterans Affairs (VA)'. Section 2 directs the Secretary to establish that office. Accountability at the VA is part of taking care of veterans, which is what this key records."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2017-05-02",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13793 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/05/02/2017-08990/improving-accountability-and-whistleblower-protection-at-the-department-of-veterans-affairs",
            "note": "Signed April 27, 2017 and published May 2, 2017 at 82 FR 20539. The register's record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13784",
        "executiveOrderNumber": 13784,
        "title": "Establishing the President's Commission on Combating Drug Addiction and the Opioid Crisis",
        "actedAt": "2017-03-29",
        "publishedAt": "2017-04-03",
        "term": "45",
        "frCitation": "82 FR 16283",
        "frDocumentNumber": "2017-06716",
        "sourceUrl": "https://www.federalregister.gov/documents/2017/04/03/2017-06716/establishing-the-presidents-commission-on-combating-drug-addiction-and-the-opioid-crisis",
        "sourceLabel": "Federal Register — Executive Order 13784, 82 FR 16283",
        "issues": [
          {
            "issueKey": "opioid_crisis",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Established the President's Commission on Combating Drug Addiction and the Opioid Crisis.",
            "rationale": "Section 1 states: 'It shall be the policy of the executive branch to combat the scourge of drug abuse, addiction, and overdose (drug addiction), including opioid abuse, addiction, and overdose (opioid crisis).' Section 2 establishes the commission."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2017-04-03",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13784 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/04/03/2017-06716/establishing-the-presidents-commission-on-combating-drug-addiction-and-the-opioid-crisis",
            "note": "Signed March 29, 2017 and published April 3, 2017 at 82 FR 16283. The register's record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Presidential Memorandum, 82 FR 50305",
        "title": "Combatting the National Drug Demand and Opioid Crisis",
        "actedAt": "2017-10-26",
        "publishedAt": "2017-10-31",
        "term": "45",
        "frCitation": "82 FR 50305",
        "frDocumentNumber": "2017-23787",
        "sourceUrl": "https://www.federalregister.gov/documents/2017/10/31/2017-23787/combatting-the-national-drug-demand-and-opioid-crisis",
        "sourceLabel": "Federal Register — Presidential Memorandum of October 26, 2017, 82 FR 50305",
        "issues": [
          {
            "issueKey": "opioid_crisis",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Declared the opioid crisis a public health emergency and directed the administration to use all lawful means to combat drug demand and opioid addiction.",
            "rationale": "Section 1 states: 'It shall be the policy of the United States to use all lawful means to combat the drug demand and opioid crisis currently afflicting our country.'"
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2017-10-31",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Presidential Memorandum of October 26, 2017 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/10/31/2017-23787/combatting-the-national-drug-demand-and-opioid-crisis",
            "note": "Signed October 26, 2017 and published October 31, 2017 at 82 FR 50305. The register's record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13766",
        "executiveOrderNumber": 13766,
        "title": "Expediting Environmental Reviews and Approvals for High Priority Infrastructure Projects",
        "actedAt": "2017-01-24",
        "publishedAt": "2017-01-30",
        "term": "45",
        "frCitation": "82 FR 8657",
        "frDocumentNumber": "2017-02029",
        "sourceUrl": "https://www.federalregister.gov/documents/2017/01/30/2017-02029/expediting-environmental-reviews-and-approvals-for-high-priority-infrastructure-projects",
        "sourceLabel": "Federal Register — Executive Order 13766, 82 FR 8657",
        "issues": [
          {
            "issueKey": "permitting_reform",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed faster environmental reviews and approvals for high-priority infrastructure projects.",
            "rationale": "Section 1 says infrastructure projects 'have been routinely and excessively delayed by agency processes and procedures.' The order sets up a process for designating high-priority projects and expediting their reviews, which is the faster-permits direction this key records."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2017-01-30",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13766 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/01/30/2017-02029/expediting-environmental-reviews-and-approvals-for-high-priority-infrastructure-projects",
            "note": "Signed January 24, 2017 and published January 30, 2017 at 82 FR 8657. In force as published on the register's own disposition record until the later revocation recorded in the next row. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          },
          {
            "status": "rescinded",
            "effectiveAt": "2021-01-20",
            "authority": "Executive Order 13990 of January 20, 2021, signed by the succeeding President",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13766 document record, disposition notes",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/01/30/2017-02029/expediting-environmental-reviews-and-approvals-for-high-priority-infrastructure-projects",
            "note": "The disposition note on the register's own record for this document reads: 'See: EO 13807, August 15, 2017; Revoked by: EO 13990, January 20, 2021'. The document no longer stands. Revocation by a later President is a presidential act, so this row is not a statement about any challenge to the document and no court is claimed to have reached it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13807",
        "executiveOrderNumber": 13807,
        "title": "Establishing Discipline and Accountability in the Environmental Review and Permitting Process for Infrastructure Projects",
        "actedAt": "2017-08-15",
        "publishedAt": "2017-08-24",
        "term": "45",
        "frCitation": "82 FR 40463",
        "frDocumentNumber": "2017-18134",
        "sourceUrl": "https://www.federalregister.gov/documents/2017/08/24/2017-18134/establishing-discipline-and-accountability-in-the-environmental-review-and-permitting-process-for",
        "sourceLabel": "Federal Register — Executive Order 13807, 82 FR 40463",
        "issues": [
          {
            "issueKey": "permitting_reform",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Set discipline and accountability rules, including timetables, for environmental reviews and permits for infrastructure projects.",
            "rationale": "Section 1 says inefficiencies in environmental reviews and permit decisions 'have delayed infrastructure investments, increased project costs'. Section 2 sets the policy of avoiding duplicative processes in those reviews."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2017-08-24",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13807 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/08/24/2017-18134/establishing-discipline-and-accountability-in-the-environmental-review-and-permitting-process-for",
            "note": "Signed August 15, 2017 and published August 24, 2017 at 82 FR 40463. In force as published on the register's own disposition record until the later revocation recorded in the next row. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          },
          {
            "status": "rescinded",
            "effectiveAt": "2021-01-20",
            "authority": "Executive Order 13990 of January 20, 2021, signed by the succeeding President",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13807 document record, disposition notes",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/08/24/2017-18134/establishing-discipline-and-accountability-in-the-environmental-review-and-permitting-process-for",
            "note": "The disposition note on the register's own record for this document reads: 'Revokes: EO 13690, January 30, 2015 See: EO 13766, January 24, 2017; EO 13781, March 13, 2017; EO 13817, December 20, 2017; EO 14030, May 20, 2021 Revoked by: EO 13990, January 20, 2021'. The document no longer stands. Revocation by a later President is a presidential act, so this row is not a statement about any challenge to the document and no court is claimed to have reached it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13821",
        "executiveOrderNumber": 13821,
        "title": "Streamlining and Expediting Requests To Locate Broadband Facilities in Rural America",
        "actedAt": "2018-01-08",
        "publishedAt": "2018-01-11",
        "term": "45",
        "frCitation": "83 FR 1507",
        "frDocumentNumber": "2018-00553",
        "sourceUrl": "https://www.federalregister.gov/documents/2018/01/11/2018-00553/streamlining-and-expediting-requests-to-locate-broadband-facilities-in-rural-america",
        "sourceLabel": "Federal Register — Executive Order 13821, 83 FR 1507",
        "issues": [
          {
            "issueKey": "broadband",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed agencies to streamline and expedite requests to locate broadband facilities on federal property, to speed broadband access in rural America.",
            "rationale": "Section 1 states: 'Americans need access to reliable, affordable broadband internet service' and that the problem 'is particularly acute in rural America', and makes it policy 'to use all viable tools to accelerate' deployment."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2018-01-11",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13821 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2018/01/11/2018-00553/streamlining-and-expediting-requests-to-locate-broadband-facilities-in-rural-america",
            "note": "Signed January 8, 2018 and published January 11, 2018 at 83 FR 1507. The register's record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13810",
        "executiveOrderNumber": 13810,
        "title": "Imposing Additional Sanctions With Respect to North Korea",
        "actedAt": "2017-09-20",
        "publishedAt": "2017-09-25",
        "term": "45",
        "frCitation": "82 FR 44705",
        "frDocumentNumber": "2017-20647",
        "sourceUrl": "https://www.federalregister.gov/documents/2017/09/25/2017-20647/imposing-additional-sanctions-with-respect-to-north-korea",
        "sourceLabel": "Federal Register — Executive Order 13810, 82 FR 44705",
        "issues": [
          {
            "issueKey": "north_korea_policy",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Imposed additional sanctions on North Korea, blocking property of persons operating in major North Korean industries and restricting vessels and aircraft that had been there.",
            "rationale": "Section 1 blocks property of persons determined 'to operate in the construction, energy, financial services, fishing, information technology, manufacturing, medical, mining, textiles, or transportation industries in North Korea'. Section 2 restricts aircraft and vessels that have been in North Korea. Keeping sanctions pressure on North Korea is what this key records."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2017-09-25",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13810 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/09/25/2017-20647/imposing-additional-sanctions-with-respect-to-north-korea",
            "note": "Signed September 20, 2017 and published September 25, 2017 at 82 FR 44705. The register's record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13846",
        "executiveOrderNumber": 13846,
        "title": "Reimposing Certain Sanctions With Respect to Iran",
        "actedAt": "2018-08-06",
        "publishedAt": "2018-08-07",
        "term": "45",
        "frCitation": "83 FR 38939",
        "frDocumentNumber": "2018-17068",
        "sourceUrl": "https://www.federalregister.gov/documents/2018/08/07/2018-17068/reimposing-certain-sanctions-with-respect-to-iran",
        "sourceLabel": "Federal Register — Executive Order 13846, 83 FR 38939",
        "issues": [
          {
            "issueKey": "iran_policy",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Reimposed sanctions on Iran after the withdrawal from the nuclear deal, targeting Iran's energy, shipping, automotive and financial sectors.",
            "rationale": "The order is titled 'Reimposing Certain Sanctions With Respect to Iran'. Section 1 authorizes blocking sanctions relating to Iran's energy, shipping and shipbuilding sectors, and section 2 targets Iran's automotive sector and trade in Iranian petroleum. Sanctions on Iran are one of the directions this key records."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2018-08-07",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13846 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2018/08/07/2018-17068/reimposing-certain-sanctions-with-respect-to-iran",
            "note": "Signed August 6, 2018 and published August 7, 2018 at 83 FR 38939. The register's record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13848",
        "executiveOrderNumber": 13848,
        "title": "Imposing Certain Sanctions in the Event of Foreign Interference in a United States Election",
        "actedAt": "2018-09-12",
        "publishedAt": "2018-09-14",
        "term": "45",
        "frCitation": "83 FR 46843",
        "frDocumentNumber": "2018-20203",
        "sourceUrl": "https://www.federalregister.gov/documents/2018/09/14/2018-20203/imposing-certain-sanctions-in-the-event-of-foreign-interference-in-a-united-states-election",
        "sourceLabel": "Federal Register — Executive Order 13848, 83 FR 46843",
        "issues": [
          {
            "issueKey": "foreign_election_interference",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Required an intelligence assessment after each federal election of any foreign interference and set up sanctions on foreign persons found to have interfered.",
            "rationale": "Section 1(a) directs that after a United States election the Director of National Intelligence 'shall conduct an assessment of any information indicating that a foreign government ... has acted with the intent or purpose of interfering in that election.'"
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2018-09-14",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13848 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2018/09/14/2018-20203/imposing-certain-sanctions-in-the-event-of-foreign-interference-in-a-united-states-election",
            "note": "Signed September 12, 2018 and published September 14, 2018 at 83 FR 46843. The register's record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13847",
        "executiveOrderNumber": 13847,
        "title": "Strengthening Retirement Security in America",
        "actedAt": "2018-08-31",
        "publishedAt": "2018-09-06",
        "term": "45",
        "frCitation": "83 FR 45321",
        "frDocumentNumber": "2018-19514",
        "sourceUrl": "https://www.federalregister.gov/documents/2018/09/06/2018-19514/strengthening-retirement-security-in-america",
        "sourceLabel": "Federal Register — Executive Order 13847, 83 FR 45321",
        "issues": [
          {
            "issueKey": "retirement_savings",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed steps to expand access to workplace retirement plans, especially for workers at small businesses.",
            "rationale": "Section 1 states: 'It shall be the policy of the Federal Government to expand access to workplace retirement plans for American workers.'"
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2018-09-06",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13847 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2018/09/06/2018-19514/strengthening-retirement-security-in-america",
            "note": "Signed August 31, 2018 and published September 6, 2018 at 83 FR 45321. The register's record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13859",
        "executiveOrderNumber": 13859,
        "title": "Maintaining American Leadership in Artificial Intelligence",
        "actedAt": "2019-02-11",
        "publishedAt": "2019-02-14",
        "term": "45",
        "frCitation": "84 FR 3967",
        "frDocumentNumber": "2019-02544",
        "sourceUrl": "https://www.federalregister.gov/documents/2019/02/14/2019-02544/maintaining-american-leadership-in-artificial-intelligence",
        "sourceLabel": "Federal Register — Executive Order 13859, 84 FR 3967",
        "issues": [
          {
            "issueKey": "tech_innovation",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Launched the American AI Initiative to sustain U.S. leadership in artificial intelligence research, development and deployment.",
            "rationale": "Section 1 states: 'Continued American leadership in AI is of paramount importance' and that leadership 'requires a concerted effort to promote advancements in technology and innovation'. Promoting AI innovation is the direction this key records. NOT mapped to ai_regulation: the order promotes development and does not set safety, testing or transparency rules."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2019-02-14",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13859 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2019/02/14/2019-02544/maintaining-american-leadership-in-artificial-intelligence",
            "note": "Signed February 11, 2019 and published February 14, 2019 at 84 FR 3967. The register's record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13868",
        "executiveOrderNumber": 13868,
        "title": "Promoting Energy Infrastructure and Economic Growth",
        "actedAt": "2019-04-10",
        "publishedAt": "2019-04-15",
        "term": "45",
        "frCitation": "84 FR 15495",
        "frDocumentNumber": "2019-07656",
        "sourceUrl": "https://www.federalregister.gov/documents/2019/04/15/2019-07656/promoting-energy-infrastructure-and-economic-growth",
        "sourceLabel": "Federal Register — Executive Order 13868, 84 FR 15495",
        "issues": [
          {
            "issueKey": "permitting_reform",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed more efficient permitting for energy infrastructure, including pipelines and export facilities.",
            "rationale": "Section 2 makes it policy to promote energy infrastructure through 'efficient permitting processes and procedures that employ a single point of accountability, avoid duplicative and redundant studies and reviews, and establish clear and reasonable timetables'."
          },
          {
            "issueKey": "lands_energy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Promoted private investment in domestic energy infrastructure to move coal, oil and natural gas.",
            "rationale": "Section 1 says the United States 'is blessed with plentiful energy resources, including abundant supplies of coal, oil, and natural gas', and section 2 promotes investment in the infrastructure that moves them. Expanding domestic energy development is what this key records."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2019-04-15",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13868 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2019/04/15/2019-07656/promoting-energy-infrastructure-and-economic-growth",
            "note": "Signed April 10, 2019 and published April 15, 2019 at 84 FR 15495. In force as published on the register's own disposition record until the later revocation recorded in the next row. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          },
          {
            "status": "rescinded",
            "effectiveAt": "2021-01-20",
            "authority": "Executive Order 13990 of January 20, 2021, signed by the succeeding President",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13868 document record, disposition notes",
            "sourceUrl": "https://www.federalregister.gov/documents/2019/04/15/2019-07656/promoting-energy-infrastructure-and-economic-growth",
            "note": "The disposition note on the register's own record for this document reads: 'Revoked by: EO 13990, January 20, 2021'. The document no longer stands. Revocation by a later President is a presidential act, so this row is not a statement about any challenge to the document and no court is claimed to have reached it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13878",
        "executiveOrderNumber": 13878,
        "title": "Establishing a White House Council on Eliminating Regulatory Barriers to Affordable Housing",
        "actedAt": "2019-06-25",
        "publishedAt": "2019-06-28",
        "term": "45",
        "frCitation": "84 FR 30853",
        "frDocumentNumber": "2019-14016",
        "sourceUrl": "https://www.federalregister.gov/documents/2019/06/28/2019-14016/establishing-a-white-house-council-on-eliminating-regulatory-barriers-to-affordable-housing",
        "sourceLabel": "Federal Register — Executive Order 13878, 84 FR 30853",
        "issues": [
          {
            "issueKey": "housing_build",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Created a White House council to identify and remove regulatory barriers that raise the cost of building housing.",
            "rationale": "Section 2 states the policy 'to address, reduce, and remove the multitude of overly burdensome regulatory barriers that artificially raise the cost of housing development' and says 'Increasing the supply of housing by removing overly burdensome regulatory barriers will reduce housing costs'."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2019-06-28",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13878 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2019/06/28/2019-14016/establishing-a-white-house-council-on-eliminating-regulatory-barriers-to-affordable-housing",
            "note": "Signed June 25, 2019 and published June 28, 2019 at 84 FR 30853. The register's record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13890",
        "executiveOrderNumber": 13890,
        "title": "Protecting and Improving Medicare for Our Nation's Seniors",
        "actedAt": "2019-10-03",
        "publishedAt": "2019-10-08",
        "term": "45",
        "frCitation": "84 FR 53573",
        "frDocumentNumber": "2019-22073",
        "sourceUrl": "https://www.federalregister.gov/documents/2019/10/08/2019-22073/protecting-and-improving-medicare-for-our-nations-seniors",
        "sourceLabel": "Federal Register — Executive Order 13890, 84 FR 53573",
        "issues": [
          {
            "issueKey": "medicare",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed actions to protect Medicare, including Medicare Advantage, and rejected replacing it with Medicare for All.",
            "rationale": "Section 1 says the proposed Medicare for All Act 'would destroy our current Medicare program' and that 'Rather than upend Medicare as we know it, my Administration will protect and improve it.'"
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2019-10-08",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13890 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2019/10/08/2019-22073/protecting-and-improving-medicare-for-our-nations-seniors",
            "note": "Signed October 3, 2019 and published October 8, 2019 at 84 FR 53573. The register's record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13925",
        "executiveOrderNumber": 13925,
        "title": "Preventing Online Censorship",
        "actedAt": "2020-05-28",
        "publishedAt": "2020-06-02",
        "term": "45",
        "frCitation": "85 FR 34079",
        "frDocumentNumber": "2020-12030",
        "sourceUrl": "https://www.federalregister.gov/documents/2020/06/02/2020-12030/preventing-online-censorship",
        "sourceLabel": "Federal Register — Executive Order 13925, 85 FR 34079",
        "issues": [
          {
            "issueKey": "section_230",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed a review aimed at narrowing the Section 230 liability shield for online platforms.",
            "rationale": "Section 2(a) states: 'It is the policy of the United States that the scope of that immunity should be clarified: the immunity should not extend beyond its text and purpose'. This key's support pole is keeping Section 230's shield, so narrowing that immunity cuts against it."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2020-06-02",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13925 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2020/06/02/2020-12030/preventing-online-censorship",
            "note": "Signed May 28, 2020 and published June 2, 2020 at 85 FR 34079. In force as published on the register's own disposition record until the later revocation recorded in the next row. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          },
          {
            "status": "rescinded",
            "effectiveAt": "2021-05-14",
            "authority": "Executive Order 14029 of May 14, 2021, signed by the succeeding President",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13925 document record, disposition notes",
            "sourceUrl": "https://www.federalregister.gov/documents/2020/06/02/2020-12030/preventing-online-censorship",
            "note": "The disposition note on the register's own record for this document reads: 'Revoked by: EO 14029, May 14, 2021'. The document no longer stands. Revocation by a later President is a presidential act, so this row is not a statement about any challenge to the document and no court is claimed to have reached it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13929",
        "executiveOrderNumber": 13929,
        "title": "Safe Policing for Safe Communities",
        "actedAt": "2020-06-16",
        "publishedAt": "2020-06-19",
        "term": "45",
        "frCitation": "85 FR 37325",
        "frDocumentNumber": "2020-13449",
        "sourceUrl": "https://www.federalregister.gov/documents/2020/06/19/2020-13449/safe-policing-for-safe-communities",
        "sourceLabel": "Federal Register — Executive Order 13929, 85 FR 37325",
        "issues": [
          {
            "issueKey": "back_police",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed federal support for state and local law enforcement, tying grants to independent credentialing on safe policing practices.",
            "rationale": "Section 1 says 'Law enforcement officers provide the essential protection that all Americans require to raise their families and lead productive lives.' Section 2 directs the Attorney General to support credentialing of law enforcement agencies."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2020-06-19",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13929 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2020/06/19/2020-13449/safe-policing-for-safe-communities",
            "note": "Signed June 16, 2020 and published June 19, 2020 at 85 FR 37325. In force as published on the register's own disposition record until the later revocation recorded in the next row. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          },
          {
            "status": "rescinded",
            "effectiveAt": "2022-05-25",
            "authority": "Executive Order 14074 of May 25, 2022, signed by the succeeding President",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13929 document record, disposition notes",
            "sourceUrl": "https://www.federalregister.gov/documents/2020/06/19/2020-13449/safe-policing-for-safe-communities",
            "note": "The disposition note on the register's own record for this document reads: 'Revoked by: EO 14074, May 25, 2022'. The document no longer stands. Revocation by a later President is a presidential act, so this row is not a statement about any challenge to the document and no court is claimed to have reached it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13937",
        "executiveOrderNumber": 13937,
        "title": "Access to Affordable Life-Saving Medications",
        "actedAt": "2020-07-24",
        "publishedAt": "2020-07-29",
        "term": "45",
        "frCitation": "85 FR 45755",
        "frDocumentNumber": "2020-16623",
        "sourceUrl": "https://www.federalregister.gov/documents/2020/07/29/2020-16623/access-to-affordable-life-saving-medications",
        "sourceLabel": "Federal Register — Executive Order 13937, 85 FR 45755",
        "issues": [
          {
            "issueKey": "insulin_costs",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed that uninsured and low-income patients be able to buy insulin and injectable epinephrine from community health centers at the centers' acquisition cost.",
            "rationale": "Section 1 notes 'The price of insulin in the United States has risen dramatically over the past decade.' Section 2 makes it policy 'to enable Americans without access to affordable insulin and injectable epinephrine ... to purchase these pharmaceuticals from an FQHC at a price that aligns with the cost at which the FQHC acquired the medication.'"
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2020-07-29",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13937 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2020/07/29/2020-16623/access-to-affordable-life-saving-medications",
            "note": "Signed July 24, 2020 and published July 29, 2020 at 85 FR 45755. The register's record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13942",
        "executiveOrderNumber": 13942,
        "title": "Addressing the Threat Posed by TikTok, and Taking Additional Steps To Address the National Emergency With Respect to the Information and Communications Technology and Services Supply Chain",
        "actedAt": "2020-08-06",
        "publishedAt": "2020-08-11",
        "term": "45",
        "frCitation": "85 FR 48637",
        "frDocumentNumber": "2020-17699",
        "sourceUrl": "https://www.federalregister.gov/documents/2020/08/11/2020-17699/addressing-the-threat-posed-by-tiktok-and-taking-additional-steps-to-address-the-national-emergency",
        "sourceLabel": "Federal Register — Executive Order 13942, 85 FR 48637",
        "issues": [
          {
            "issueKey": "tiktok_ban",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Prohibited transactions with ByteDance, TikTok's Chinese parent company, unless it cut ties.",
            "rationale": "Section 1(a) prohibits 'any transaction by any person, or with respect to any property, subject to the jurisdiction of the United States, with ByteDance Ltd.' Forcing TikTok's owner to cut ties or lose access is the direction this key records."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2020-08-11",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13942 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2020/08/11/2020-17699/addressing-the-threat-posed-by-tiktok-and-taking-additional-steps-to-address-the-national-emergency",
            "note": "Signed August 6, 2020 and published August 11, 2020 at 85 FR 48637. In force as published on the register's own disposition record until the later revocation recorded in the next row. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          },
          {
            "status": "rescinded",
            "effectiveAt": "2021-06-09",
            "authority": "Executive Order 14034 of June 9, 2021, signed by the succeeding President",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13942 document record, disposition notes",
            "sourceUrl": "https://www.federalregister.gov/documents/2020/08/11/2020-17699/addressing-the-threat-posed-by-tiktok-and-taking-additional-steps-to-address-the-national-emergency",
            "note": "The disposition note on the register's own record for this document reads: 'See: EO 13873, May 15, 2019 Revoked by: EO 14034, June 9, 2021'. The document no longer stands. Revocation by a later President is a presidential act, so this row is not a statement about any challenge to the document and no court is claimed to have reached it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13971",
        "executiveOrderNumber": 13971,
        "title": "Addressing the Threat Posed by Applications and Other Software Developed or Controlled by Chinese Companies",
        "actedAt": "2021-01-05",
        "publishedAt": "2021-01-08",
        "term": "45",
        "frCitation": "86 FR 1249",
        "frDocumentNumber": "2021-00305",
        "sourceUrl": "https://www.federalregister.gov/documents/2021/01/08/2021-00305/addressing-the-threat-posed-by-applications-and-other-software-developed-or-controlled-by-chinese",
        "sourceLabel": "Federal Register — Executive Order 13971, 86 FR 1249",
        "issues": [
          {
            "issueKey": "tiktok_ban",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Prohibited transactions with companies that develop or control several Chinese apps, including Alipay, WeChat Pay and QQ.",
            "rationale": "Section 1(a) prohibits transactions 'with persons that develop or control the following Chinese connected software applications ... Alipay, CamScanner, QQ Wallet, SHAREit, Tencent QQ, VMate, WeChat Pay, and WPS Office.'"
          },
          {
            "issueKey": "china_policy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Restricted Chinese-controlled apps over national-security concerns.",
            "rationale": "The order addresses 'the threat posed by applications and other software developed or controlled by Chinese companies', extending the restrictions on Chinese-controlled applications."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2021-01-08",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13971 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2021/01/08/2021-00305/addressing-the-threat-posed-by-applications-and-other-software-developed-or-controlled-by-chinese",
            "note": "Signed January 5, 2021 and published January 8, 2021 at 86 FR 1249. In force as published on the register's own disposition record until the later revocation recorded in the next row. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          },
          {
            "status": "rescinded",
            "effectiveAt": "2021-06-09",
            "authority": "Executive Order 14034 of June 9, 2021, signed by the succeeding President",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13971 document record, disposition notes",
            "sourceUrl": "https://www.federalregister.gov/documents/2021/01/08/2021-00305/addressing-the-threat-posed-by-applications-and-other-software-developed-or-controlled-by-chinese",
            "note": "The disposition note on the register's own record for this document reads: 'See: EO 13873, May 15, 2019 Revoked by: EO 14034, June 9, 2021'. The document no longer stands. Revocation by a later President is a presidential act, so this row is not a statement about any challenge to the document and no court is claimed to have reached it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 13969",
        "executiveOrderNumber": 13969,
        "title": "Expanding Educational Opportunity Through School Choice",
        "actedAt": "2020-12-28",
        "publishedAt": "2021-01-04",
        "term": "45",
        "frCitation": "86 FR 219",
        "frDocumentNumber": "2020-29235",
        "sourceUrl": "https://www.federalregister.gov/documents/2021/01/04/2020-29235/expanding-educational-opportunity-through-school-choice",
        "sourceLabel": "Federal Register — Executive Order 13969, 86 FR 219",
        "issues": [
          {
            "issueKey": "school_choice",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed that Community Services Block Grant funds be usable for emergency learning scholarships, including private or parochial school tuition.",
            "rationale": "Section 2 directs the Secretary of Health and Human Services to allow block-grant funds 'to provide emergency learning scholarships to disadvantaged families', which 'may be used for: (i) tuition and fees for a private or parochial school; (ii) homeschool, microschool, or learning-pod costs'."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2021-01-04",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 13969 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2021/01/04/2020-29235/expanding-educational-opportunity-through-school-choice",
            "note": "Signed December 28, 2020 and published January 4, 2021 at 86 FR 219. The register's record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Presidential Memorandum, 82 FR 8493",
        "title": "Hiring Freeze",
        "actedAt": "2017-01-23",
        "publishedAt": "2017-01-25",
        "term": "45",
        "frCitation": "82 FR 8493",
        "frDocumentNumber": "2017-01842",
        "sourceUrl": "https://www.federalregister.gov/documents/2017/01/25/2017-01842/hiring-freeze",
        "sourceLabel": "Federal Register — Presidential Memorandum of January 23, 2017, 82 FR 8493",
        "issues": [
          {
            "issueKey": "federal_workforce_cuts",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Ordered an across-the-board freeze on hiring federal civilian employees.",
            "rationale": "The memorandum states: 'I hereby order a freeze on the hiring of Federal civilian employees to be applied across the board in the executive branch.' A hiring freeze is one of the workforce reductions this key names."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2017-01-25",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Presidential Memorandum of January 23, 2017 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/01/25/2017-01842/hiring-freeze",
            "note": "Signed January 23, 2017 and published January 25, 2017 at 82 FR 8493. The register's record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Presidential Memorandum, 82 FR 8663",
        "title": "Construction of the Keystone XL Pipeline",
        "actedAt": "2017-01-24",
        "publishedAt": "2017-01-30",
        "term": "45",
        "frCitation": "82 FR 8663",
        "frDocumentNumber": "2017-02035",
        "sourceUrl": "https://www.federalregister.gov/documents/2017/01/30/2017-02035/construction-of-the-keystone-xl-pipeline",
        "sourceLabel": "Federal Register — Presidential Memorandum of January 24, 2017, 82 FR 8663",
        "issues": [
          {
            "issueKey": "lands_energy",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Invited TransCanada to resubmit its application for a Presidential permit to build the Keystone XL Pipeline.",
            "rationale": "Section 2 states: 'I hereby invite TransCanada Keystone Pipeline, L.P. (TransCanada), to promptly re-submit its application to the Department of State for a Presidential permit for the construction and operation of the Keystone XL Pipeline'."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2017-01-30",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Presidential Memorandum of January 24, 2017 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/01/30/2017-02035/construction-of-the-keystone-xl-pipeline",
            "note": "Signed January 24, 2017 and published January 30, 2017 at 82 FR 8663. The register's record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Presidential Memorandum, 82 FR 8497",
        "title": "Withdrawal of the United States From the Trans- Pacific Partnership Negotiations and Agreement",
        "actedAt": "2017-01-23",
        "publishedAt": "2017-01-25",
        "term": "45",
        "frCitation": "82 FR 8497",
        "frDocumentNumber": "2017-01845",
        "sourceUrl": "https://www.federalregister.gov/documents/2017/01/25/2017-01845/withdrawal-of-the-united-states-from-the-trans--pacific-partnership-negotiations-and-agreement",
        "sourceLabel": "Federal Register — Presidential Memorandum of January 23, 2017, 82 FR 8497",
        "issues": [
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed the Trade Representative to withdraw the United States from the Trans-Pacific Partnership and pursue bilateral trade deals.",
            "rationale": "The memorandum directs the Trade Representative 'to withdraw the United States as a signatory to the Trans-Pacific Partnership (TPP), to permanently withdraw the United States from TPP negotiations, and to begin pursuing, wherever possible, bilateral trade negotiations to promote American industry, protect American workers, and raise American wages.'"
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2017-01-25",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Presidential Memorandum of January 23, 2017 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/01/25/2017-01845/withdrawal-of-the-united-states-from-the-trans--pacific-partnership-negotiations-and-agreement",
            "note": "Signed January 23, 2017 and published January 25, 2017 at 82 FR 8497. The register's record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Presidential Memorandum, 83 FR 13099",
        "title": "Actions by the United States Related to the Section 301 Investigation of China's Laws, Policies, Practices, or Actions Related to Technology Transfer, Intellectual Property, and Innovation",
        "actedAt": "2018-03-22",
        "publishedAt": "2018-03-27",
        "term": "45",
        "frCitation": "83 FR 13099",
        "frDocumentNumber": "2018-06304",
        "sourceUrl": "https://www.federalregister.gov/documents/2018/03/27/2018-06304/actions-by-the-united-states-related-to-the-section-301-investigation-of-chinas-laws-policies",
        "sourceLabel": "Federal Register — Presidential Memorandum of March 22, 2018, 83 FR 13099",
        "issues": [
          {
            "issueKey": "tariffs_china",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed the Trade Representative to act under Section 301 against China's trade practices, including considering increased tariffs on goods from China.",
            "rationale": "Section 1(a) directs: 'The Trade Representative shall consider whether such action should include increased tariffs on goods from China.'"
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2018-03-27",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Presidential Memorandum of March 22, 2018 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2018/03/27/2018-06304/actions-by-the-united-states-related-to-the-section-301-investigation-of-chinas-laws-policies",
            "note": "Signed March 22, 2018 and published March 27, 2018 at 83 FR 13099. The register's record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Presidential Memorandum, 83 FR 16179",
        "title": "Ending \"Catch and Release\" at the Border of the United States and Directing Other Enhancements to Immigration Enforcement",
        "actedAt": "2018-04-06",
        "publishedAt": "2018-04-13",
        "term": "45",
        "frCitation": "83 FR 16179",
        "frDocumentNumber": "2018-07962",
        "sourceUrl": "https://www.federalregister.gov/documents/2018/04/13/2018-07962/ending-catch-and-release-at-the-border-of-the-united-states-and-directing-other-enhancements-to",
        "sourceLabel": "Federal Register — Presidential Memorandum of April 6, 2018, 83 FR 16179",
        "issues": [
          {
            "issueKey": "asylum_rules",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed steps to end catch and release at the border.",
            "rationale": "Section 2 is titled 'Ending \"Catch and Release\"' and requires a report detailing 'all measures that their respective departments have pursued or are pursuing to expeditiously end \"catch and release\" practices.'"
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2018-04-13",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Presidential Memorandum of April 6, 2018 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2018/04/13/2018-07962/ending-catch-and-release-at-the-border-of-the-united-states-and-directing-other-enhancements-to",
            "note": "Signed April 6, 2018 and published April 13, 2018 at 83 FR 16179. The register's record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Presidential Memorandum, 82 FR 39007",
        "title": "Addressing China's Laws, Policies, Practices, and Actions Related to Intellectual Property, Innovation, and Technology",
        "actedAt": "2017-08-14",
        "publishedAt": "2017-08-17",
        "term": "45",
        "frCitation": "82 FR 39007",
        "frDocumentNumber": "2017-17528",
        "sourceUrl": "https://www.federalregister.gov/documents/2017/08/17/2017-17528/addressing-chinas-laws-policies-practices-and-actions-related-to-intellectual-property-innovation",
        "sourceLabel": "Federal Register — Presidential Memorandum of August 14, 2017, 82 FR 39007",
        "issues": [
          {
            "issueKey": "china_policy",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed consideration of a Section 301 investigation into China's intellectual-property and technology-transfer practices.",
            "rationale": "Section 1 says 'China has implemented laws, policies, and practices' on intellectual property and technology transfer, and the memorandum directs the Trade Representative to consider investigating them."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2017-08-17",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Presidential Memorandum of August 14, 2017 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2017/08/17/2017-17528/addressing-chinas-laws-policies-practices-and-actions-related-to-intellectual-property-innovation",
            "note": "Signed August 14, 2017 and published August 17, 2017 at 82 FR 39007. The register's record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Proclamation 9844",
        "title": "Declaring a National Emergency Concerning the Southern Border of the United States",
        "actedAt": "2019-02-15",
        "publishedAt": "2019-02-20",
        "term": "45",
        "frCitation": "84 FR 4949",
        "frDocumentNumber": "2019-03011",
        "sourceUrl": "https://www.federalregister.gov/documents/2019/02/20/2019-03011/declaring-a-national-emergency-concerning-the-southern-border-of-the-united-states",
        "sourceLabel": "Federal Register — Proclamation 9844, 84 FR 4949",
        "issues": [
          {
            "issueKey": "border_security",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Declared a national emergency concerning the southern border and directed military support for border security.",
            "rationale": "Section 1 directs the Secretary of Defense to order Ready Reserve units to active duty 'to assist and support the activities of the Secretary of Homeland Security at the southern border.'"
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2019-02-20",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Proclamation 9844 document record",
            "sourceUrl": "https://www.federalregister.gov/documents/2019/02/20/2019-03011/declaring-a-national-emergency-concerning-the-southern-border-of-the-united-states",
            "note": "Signed February 15, 2019 and published February 20, 2019 at 84 FR 4949. The register's record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14387",
        "executiveOrderNumber": 14387,
        "title": "Promoting the National Defense by Ensuring an Adequate Supply of Elemental Phosphorus and Glyphosate-Based Herbicides",
        "actedAt": "2026-02-18",
        "publishedAt": "2026-02-23",
        "term": "47",
        "frCitation": "91 FR 8703",
        "frDocumentNumber": "2026-03628",
        "sourceUrl": "https://www.federalregister.gov/documents/2026/02/23/2026-03628/promoting-the-national-defense-by-ensuring-an-adequate-supply-of-elemental-phosphorus-and",
        "sourceLabel": "Federal Register — Executive Order 14387, 91 FR 8703",
        "issues": [
          {
            "issueKey": "strong_defense",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Used the Defense Production Act to secure the domestic supply of elemental phosphorus, which the order calls crucial to military readiness, and of the glyphosate-based herbicides made from it.",
            "counts": "Defense supply-chain and industrial-base measures are part of what this issue records. The order's title, findings and delegated authority are all framed around national defense and military readiness.",
            "rationale": "Section 1 finds that elemental phosphorus \"is pervasive in defense supply chains and is therefore crucial to military readiness and national defense\" and that it is \"a key input in smoke, illumination, and incendiary devices and is a critical component for manufacturing the semiconductors that are central to numerous defense technologies\". It finds that inadequate domestic production leaves the Nation \"vulnerable to hostile foreign actors\" and poses \"an imminent threat to military readiness\". Section 2(a) delegates the President's section 101 Defense Production Act authority over priorities and allocation for these materials to the Secretary of Agriculture, and section 2(b) directs the Secretary to use it \"in consultation with the Secretary of War\". Securing a defense industrial-base input is what this key records."
          },
          {
            "issueKey": "rural_ag",
            "direction": "advances",
            "isPrimary": false,
            "weight": 75,
            "plain": "Acted to keep glyphosate-based herbicides available to farmers and ranchers, on the finding that losing access would raise their costs and cut crop yields.",
            "counts": "The operating economics of farming are what this issue records. The order treats continued access to glyphosate-based herbicides as necessary for growers to keep yields high and production costs low.",
            "rationale": "Section 1 states that glyphosate-based herbicides \"play a critical role in maintaining America's agricultural advantage by enabling farmers to efficiently and cost-effectively produce food and livestock feed\" and allow \"United States farmers and ranchers to maintain high yields and low production costs\". It finds that \"any major restrictions in access to glyphosate-based herbicides would result in economic losses for growers\". Section 2 gives the Secretary of Agriculture authority to set priorities and allocation to ensure a continued and adequate supply. Removing a cost and supply risk for working farms is the direction this key records as advancing."
          },
          {
            "issueKey": "pesticide_rules",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 70,
            "plain": "Put federal priority behind keeping glyphosate-based herbicides in production and told the Agriculture Secretary not to let any order under it put the domestic producer at risk.",
            "counts": "How strictly pesticides are kept available and reviewed is what this issue records. The order treats restrictions on access to glyphosate-based herbicides as a threat and protects the producer of the widely used herbicide.",
            "rationale": "Section 1 says there is \"no direct one-for-one chemical alternative to glyphosate-based herbicides\" and that \"any major restrictions in access to glyphosate-based herbicides would result in economic losses for growers\". Section 2(d) directs that the Secretary \"shall ensure that any order, rule, or regulation issued under this section does not place the corporate viability of any domestic producer of elemental phosphorus or glyphosate-based herbicides at risk.\" The order does not itself change a registration review, but it sets federal policy against restricting the widely used herbicide and shields its producer, which runs against this key's pole of keeping federal review of pesticides."
          },
          {
            "issueKey": "public_health_vs_chemical_liability",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 65,
            "plain": "Conferred the Defense Production Act's compliance immunity on producers carrying out the order, shielding them from liability for acts that follow from complying with it.",
            "counts": "Whether chemical and pesticide makers can be held liable is what this issue records. The order grants producers a statutory immunity tied to compliance with it.",
            "rationale": "Section 3, headed Immunity, states: \"This order confers all immunity provided for in section 707 of the Act (50 U.S.C. 4557).\" It adds that \"domestic producers of elemental phosphorus and glyphosate-based herbicides are required to comply with this order, in accordance with the provisions of 7 CFR part 789.\" Section 707 shields a person from liability for damages or penalties for acts or failures to act resulting from compliance with an order issued under the Act. Granting that immunity runs against this key's pole of keeping chemical and pesticide makers answerable in court. The immunity is the compliance immunity in section 707, not a ruling on state failure-to-warn suits."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2026-02-23",
            "authority": "Signed by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14387 document record, 91 FR 8703",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/02/23/2026-03628/promoting-the-national-defense-by-ensuring-an-adequate-supply-of-elemental-phosphorus-and",
            "note": "Signed February 18, 2026 and published February 23, 2026 at 91 FR 8703. The register's record for this document carries only the cross-reference \"See: EO 13603, March 16, 2012\" and no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register's record of presidential action and is not a statement about any challenge to the document."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14149",
        "executiveOrderNumber": 14149,
        "title": "Restoring Freedom of Speech and Ending Federal Censorship",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/28/2025-01902/restoring-freedom-of-speech-and-ending-federal-censorship",
        "sourceLabel": "Federal Register — Executive Order 14149, 90 FR 8243",
        "frCitation": "90 FR 8243",
        "frDocumentNumber": "2025-01902",
        "publishedAt": "2025-01-28",
        "issues": [
          {
            "issueKey": "free_speech",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Made it federal policy that no federal officer or taxpayer resources may be used to unconstitutionally abridge Americans' speech, and ordered the Attorney General to investigate federal censorship activity over the prior four-year span.",
            "rationale": "Section 2 sets the policy to 'secure the right of the American people to engage in constitutionally protected speech' and to ensure no federal officer or taxpayer resources are used to 'unconstitutionally abridge the free speech of any American citizen'. Section 3 bars agencies from acting contrary to that policy and directs the Attorney General to investigate federal activities over the last four-year span and recommend remedial actions."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-28",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14149 document record, 90 FR 8243",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/28/2025-01902/restoring-freedom-of-speech-and-ending-federal-censorship",
            "note": "Signed 2025-01-20 and published 2025-01-28 at 90 FR 8243. The register's disposition record for this document reads: 'See: EO 14239, March 18, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14155",
        "executiveOrderNumber": 14155,
        "title": "Withdrawing the United States From the World Health Organization",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/29/2025-01957/withdrawing-the-united-states-from-the-world-health-organization",
        "sourceLabel": "Federal Register — Executive Order 14155, 90 FR 8361",
        "frCitation": "90 FR 8361",
        "frDocumentNumber": "2025-01957",
        "publishedAt": "2025-01-29",
        "issues": [
          {
            "issueKey": "america_first_fp",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Withdrew the United States from the World Health Organization, paused future transfers of U.S. funds and personnel to it, and ended negotiations on the WHO Pandemic Agreement.",
            "rationale": "Section 2(a) states that the United States intends to withdraw from the WHO and revokes the January 20, 2021 letter that had retracted the 2020 withdrawal notice. Section 2(d) directs the Secretary of State and OMB to pause future transfers of U.S. Government funds, support or resources to the WHO and to recall personnel working with it. Section 4 directs the Secretary of State to cease negotiations on the WHO Pandemic Agreement and the International Health Regulations amendments."
          },
          {
            "issueKey": "pandemic_preparedness",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 60,
            "plain": "Pulled the United States out of the main international body for disease monitoring and pandemic coordination, and ordered the 2024 U.S. Global Health Security Strategy reviewed and replaced.",
            "rationale": "Section 2(d) pauses U.S. funds and recalls personnel from the WHO, the international body that coordinates disease monitoring and outbreak response, and section 2(e) directs the White House Office of Pandemic Preparedness and Response Policy to 'review, rescind, and replace the 2024 U.S. Global Health Security Strategy'. Section 4 ends U.S. participation in negotiating the WHO Pandemic Agreement. The secondary mapping records the withdrawal from international pandemic coordination, not a judgment on domestic preparedness spending."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-29",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14155 document record, 90 FR 8361",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/29/2025-01957/withdrawing-the-united-states-from-the-world-health-organization",
            "note": "Signed 2025-01-20 and published 2025-01-29 at 90 FR 8361. The register's disposition record for this document reads: 'Revokes: EO 13987, January 20, 2021; Memo of July 15, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14157",
        "executiveOrderNumber": 14157,
        "title": "Designating Cartels and Other Organizations as Foreign Terrorist Organizations and Specially Designated Global Terrorists",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/29/2025-02004/designating-cartels-and-other-organizations-as-foreign-terrorist-organizations-and-specially",
        "sourceLabel": "Federal Register — Executive Order 14157, 90 FR 8439",
        "frCitation": "90 FR 8439",
        "frDocumentNumber": "2025-02004",
        "publishedAt": "2025-01-29",
        "issues": [
          {
            "issueKey": "immig_fentanyl",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Created a process to designate cartels, Tren de Aragua and MS-13 as Foreign Terrorist Organizations or Specially Designated Global Terrorists, and declared a national emergency over their threat.",
            "rationale": "Section 1 creates a process by which certain international cartels and other organizations will be designated as Foreign Terrorist Organizations or Specially Designated Global Terrorists, and section 1(c) declares a national emergency under IEEPA. Section 2 sets the policy of ensuring 'the total elimination of these organizations' presence in the United States'. Section 3(a) directs the Secretary of State to recommend designations within 14 days."
          },
          {
            "issueKey": "deportations",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Directed the Attorney General and Homeland Security to prepare to invoke the Alien Enemies Act and to ready facilities to expedite removal of members of the designated organizations.",
            "rationale": "Section 3(b) directs the Attorney General and the Secretary of Homeland Security to 'make operational preparations regarding the implementation of any decision I make to invoke the Alien Enemies Act' and 'to prepare such facilities as necessary to expedite the removal of those who may be designated under this order'."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-29",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14157 document record, 90 FR 8439",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/29/2025-02004/designating-cartels-and-other-organizations-as-foreign-terrorist-organizations-and-specially",
            "note": "Signed 2025-01-20 and published 2025-01-29 at 90 FR 8439. The register's disposition record for this document reads: 'Amends: EO 13224, September 23, 2001; See: EO 14193, February 1, 2025; EO 14195, February 1, 2025; Notice of January 12, 2026 (91 FR 1665)'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14160",
        "executiveOrderNumber": 14160,
        "title": "Protecting the Meaning and Value of American Citizenship",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/29/2025-02007/protecting-the-meaning-and-value-of-american-citizenship",
        "sourceLabel": "Federal Register — Executive Order 14160, 90 FR 8449",
        "frCitation": "90 FR 8449",
        "frDocumentNumber": "2025-02007",
        "publishedAt": "2025-01-29",
        "issues": [
          {
            "issueKey": "birthright_citizenship",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 100,
            "plain": "Directed agencies not to issue or accept documents recognizing U.S. citizenship for children born here to a mother unlawfully present, or lawfully but temporarily present, when the father is not a citizen or lawful permanent resident.",
            "rationale": "Section 2(a) sets the policy that no department or agency shall issue documents recognizing United States citizenship, or accept documents purporting to recognize it, for persons born in the United States when the mother was unlawfully present and the father was not a U.S. citizen or lawful permanent resident, or when the mother's presence was lawful but temporary and the father was not a citizen or lawful permanent resident. Section 2(b) applies this to persons born more than 30 days after the order. The key's chip is keeping automatic citizenship for every child born on U.S. soil, so the order cuts against it."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-29",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14160 document record, 90 FR 8449",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/29/2025-02007/protecting-the-meaning-and-value-of-american-citizenship",
            "note": "Signed 2025-01-20 and published 2025-01-29 at 90 FR 8449. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14163",
        "executiveOrderNumber": 14163,
        "title": "Realigning the United States Refugee Admissions Program",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/30/2025-02011/realigning-the-united-states-refugee-admissions-program",
        "sourceLabel": "Federal Register — Executive Order 14163, 90 FR 8459",
        "frCitation": "90 FR 8459",
        "frDocumentNumber": "2025-02011",
        "publishedAt": "2025-01-30",
        "issues": [
          {
            "issueKey": "immig_legal",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 80,
            "plain": "Suspended entry of refugees under the U.S. Refugee Admissions Program and suspended decisions on refugee applications, with only case-by-case exceptions.",
            "rationale": "Section 3(a) proclaims under INA sections 212(f) and 215(a) that entry of refugees under the USRAP would be detrimental to the interests of the United States and directs that such entry be suspended. Section 3(b) suspends decisions on applications for refugee status. Section 3(c) allows case-by-case admissions only when jointly found to be in the national interest. Section 5 revokes Executive Order 14013 of February 4, 2021. The key's chip is to expand and speed up legal immigration pathways, and refugees admitted through the USRAP are a legal admission channel, so suspending it cuts against the key."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-30",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14163 document record, 90 FR 8459",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/30/2025-02011/realigning-the-united-states-refugee-admissions-program",
            "note": "Signed 2025-01-20 and published 2025-01-30 at 90 FR 8459. The register's disposition record for this document reads: 'Revokes: EO 14013, February 4, 2021; See: Presidential Determination 2025-13, September 30, 2025; Presidential Determination 2026-14, May 21, 2026; Presidential Determination 2026-24, September 25, 2026'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14168",
        "executiveOrderNumber": 14168,
        "title": "Defending Women From Gender Ideology Extremism and Restoring Biological Truth to the Federal Government",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/30/2025-02090/defending-women-from-gender-ideology-extremism-and-restoring-biological-truth-to-the-federal",
        "sourceLabel": "Federal Register — Executive Order 14168, 90 FR 8615",
        "frCitation": "90 FR 8615",
        "frDocumentNumber": "2025-02090",
        "publishedAt": "2025-01-30",
        "issues": [
          {
            "issueKey": "lgbtq_rights",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 100,
            "plain": "Directed the federal government to recognize only two sexes, male and female, defined by biology, to list sex rather than gender identity on passports and federal records, and to end federal funding of gender ideology.",
            "rationale": "Section 2 sets the policy 'to recognize two sexes, male and female' and defines sex as an immutable biological classification that does not include gender identity. Section 3(d) directs that passports, visas and Global Entry cards reflect the holder's sex as defined in the order. Section 3(e) directs agencies to remove statements that promote gender ideology and to 'end the Federal funding of gender ideology'. The order rescinds Executive Orders 13988, 14004, 14021 and 14075. The taxonomy keeps transgender questions about documents and federal policy on lgbtq_rights."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-30",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14168 document record, 90 FR 8615",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/30/2025-02090/defending-women-from-gender-ideology-extremism-and-restoring-biological-truth-to-the-federal",
            "note": "Signed 2025-01-20 and published 2025-01-30 at 90 FR 8615. The register's disposition record for this document reads: 'Rescinds: EO 13988, January 20, 2021; EO 14004, January 25, 2021; EO 14021, March 8, 2021; EO 14075, June 15, 2022; See: EO 14183, January 27, 2025; EO 14185, January 27, 2025; EO 14201, February 5, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14182",
        "executiveOrderNumber": 14182,
        "title": "Enforcing the Hyde Amendment",
        "actedAt": "2025-01-24",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/31/2025-02175/enforcing-the-hyde-amendment",
        "sourceLabel": "Federal Register — Executive Order 14182, 90 FR 8751",
        "frCitation": "90 FR 8751",
        "frDocumentNumber": "2025-02175",
        "publishedAt": "2025-01-31",
        "issues": [
          {
            "issueKey": "pro_life",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Made it federal policy to end the use of federal taxpayer dollars to fund or promote elective abortion, and revoked two 2022 orders on abortion access.",
            "rationale": "Section 1 states: 'It is the policy of the United States, in line with the Hyde Amendment, to end the forced use of Federal taxpayer dollars to fund or promote elective abortion.' Section 2 revokes Executive Order 14076 of July 8, 2022 and Executive Order 14079 of August 3, 2022. Section 3 directs OMB to issue implementation guidance."
          },
          {
            "issueKey": "pro_choice",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 70,
            "plain": "Ended federal funding and promotion of elective abortion and revoked the 2022 orders that had directed agencies to protect abortion access.",
            "rationale": "The same provisions that end taxpayer funding or promotion of elective abortion, and that revoke Executive Orders 14076 and 14079, cut against the key of protecting abortion access and reproductive freedom."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-31",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14182 document record, 90 FR 8751",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/31/2025-02175/enforcing-the-hyde-amendment",
            "note": "Signed 2025-01-24 and published 2025-01-31 at 90 FR 8751. The register's disposition record for this document reads: 'Revokes: EO 14076, July 8, 2022; EO 14079, August 3, 2022'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14184",
        "executiveOrderNumber": 14184,
        "title": "Reinstating Service Members Discharged Under the Military's COVID-19 Vaccination Mandate",
        "actedAt": "2025-01-27",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/03/2025-02180/reinstating-service-members-discharged-under-the-militarys-covid-19-vaccination-mandate",
        "sourceLabel": "Federal Register — Executive Order 14184, 90 FR 8761",
        "frCitation": "90 FR 8761",
        "frDocumentNumber": "2025-02180",
        "publishedAt": "2025-02-03",
        "issues": [
          {
            "issueKey": "medical_freedom",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Made reinstatement, former rank and full back pay available to service members discharged solely for refusing the COVID-19 vaccine.",
            "rationale": "Section 2 directs the Secretary of Defense or Homeland Security to 'make reinstatement available to all members of the military (active and reserve) who were discharged solely for refusal to receive the COVID-19 vaccine' and to let them revert to former rank and receive full back pay, benefits and bonuses. Section 1 calls the mandate 'an unfair, overbroad, and completely unnecessary burden on our service members'."
          },
          {
            "issueKey": "military_pay_families",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Restored back pay, benefits and bonus payments to reinstated service members who had been discharged for refusing the COVID-19 vaccine.",
            "rationale": "Section 2(b) directs that reinstated service members 'revert to their former rank and receive full back pay, benefits, bonus payments, or compensation'. The link is narrow: it restores pay lost by a specific group rather than raising pay across the force."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-03",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14184 document record, 90 FR 8761",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/03/2025-02180/reinstating-service-members-discharged-under-the-militarys-covid-19-vaccination-mandate",
            "note": "Signed 2025-01-27 and published 2025-02-03 at 90 FR 8761. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14187",
        "executiveOrderNumber": 14187,
        "title": "Protecting Children From Chemical and Surgical Mutilation",
        "actedAt": "2025-01-28",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/03/2025-02194/protecting-children-from-chemical-and-surgical-mutilation",
        "sourceLabel": "Federal Register — Executive Order 14187, 90 FR 8771",
        "frCitation": "90 FR 8771",
        "frDocumentNumber": "2025-02194",
        "publishedAt": "2025-02-03",
        "issues": [
          {
            "issueKey": "lgbtq_rights",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 90,
            "plain": "Made it federal policy not to fund, sponsor or support medical interventions for gender transition in people under 19, and directed agencies to end federal research and education grants to institutions that provide them.",
            "rationale": "Section 1 states that it is the policy of the United States that it 'will not fund, sponsor, promote, assist, or support the so-called transition of a child from one sex to another'. Section 4 directs agencies providing research or education grants to medical institutions to ensure those institutions end such procedures. Section 5 directs HHS to act through Medicare and Medicaid conditions of participation and other authorities. The taxonomy keeps transgender care questions on lgbtq_rights."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-03",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14187 document record, 90 FR 8771",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/03/2025-02194/protecting-children-from-chemical-and-surgical-mutilation",
            "note": "Signed 2025-01-28 and published 2025-02-03 at 90 FR 8771. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14191",
        "executiveOrderNumber": 14191,
        "title": "Expanding Educational Freedom and Opportunity for Families",
        "actedAt": "2025-01-29",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/03/2025-02233/expanding-educational-freedom-and-opportunity-for-families",
        "sourceLabel": "Federal Register — Executive Order 14191, 90 FR 8859",
        "frCitation": "90 FR 8859",
        "frDocumentNumber": "2025-02233",
        "publishedAt": "2025-02-03",
        "issues": [
          {
            "issueKey": "school_choice",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Directed the Education Department to guide states on using federal formula funds for K-12 educational choice, and directed reviews of how federal grants, child-care block grants, military and Bureau of Indian Education funds could support private, faith-based or charter options.",
            "rationale": "Section 2 states: 'It is the policy of my Administration to support parents in choosing and directing the upbringing and education of their children.' Section 3 directs the Secretary of Education to issue guidance on how states can use federal formula funds to support K-12 educational choice initiatives. Sections 5 through 7 direct HHS, Defense and Interior to examine using block grants and department funds so families can choose private, faith-based or public charter schools."
          },
          {
            "issueKey": "edu_parental",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Set administration policy to support parents in choosing and directing their children's education.",
            "rationale": "Section 2 states the policy 'to support parents in choosing and directing the upbringing and education of their children', which gives parents more say over where and how their children are taught."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-03",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14191 document record, 90 FR 8859",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/03/2025-02233/expanding-educational-freedom-and-opportunity-for-families",
            "note": "Signed 2025-01-29 and published 2025-02-03 at 90 FR 8859. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14210",
        "executiveOrderNumber": 14210,
        "title": "Implementing the President's \"Department of Government Efficiency\" Workforce Optimization Initiative",
        "actedAt": "2025-02-11",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/14/2025-02762/implementing-the-presidents-department-of-government-efficiency-workforce-optimization-initiative",
        "sourceLabel": "Federal Register — Executive Order 14210, 90 FR 9669",
        "frCitation": "90 FR 9669",
        "frDocumentNumber": "2025-02762",
        "publishedAt": "2025-02-14",
        "issues": [
          {
            "issueKey": "federal_workforce_cuts",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Required agencies to hire no more than one employee for every four who leave, and to prepare large-scale reductions in force, as part of the DOGE workforce optimization initiative.",
            "rationale": "Section 3(a) requires that each agency 'hire no more than one employee for every four employees that depart'. Section 3(c) directs agency heads to 'promptly undertake preparations to initiate large-scale reductions in force (RIFs)' and to separate temporary employees and reemployed annuitants in areas likely to be subject to them."
          },
          {
            "issueKey": "doge",
            "direction": "advances",
            "isPrimary": false,
            "weight": 80,
            "plain": "Put each agency's DOGE Team Lead into hiring decisions and required monthly hiring reports to the U.S. DOGE Service.",
            "rationale": "Section 3(b) requires new career hiring decisions to be made in consultation with the agency's DOGE Team Lead, bars filling vacancies the DOGE Team Lead assesses should not be filled unless the agency head decides otherwise, and requires monthly hiring reports to the USDS Administrator."
          },
          {
            "issueKey": "cut_spending",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Aimed to shrink the federal workforce through attrition and large-scale reductions in force to eliminate waste and bloat.",
            "rationale": "Section 1 says the order begins a transformation of the federal bureaucracy 'by eliminating waste, bloat, and insularity', and section 3 pairs a one-for-four hiring ratio with large-scale reductions in force."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-14",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14210 document record, 90 FR 9669",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/14/2025-02762/implementing-the-presidents-department-of-government-efficiency-workforce-optimization-initiative",
            "note": "Signed 2025-02-11 and published 2025-02-14 at 90 FR 9669. The register's disposition record for this document reads: 'See: EO 14158, January 20, 2025; EO 14170, January 20, 2025; Presidential Memorandum, January 20, 2025; EO 14356, October 15, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14218",
        "executiveOrderNumber": 14218,
        "title": "Ending Taxpayer Subsidization of Open Borders",
        "actedAt": "2025-02-19",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/25/2025-03137/ending-taxpayer-subsidization-of-open-borders",
        "sourceLabel": "Federal Register — Executive Order 14218, 90 FR 10581",
        "frCitation": "90 FR 10581",
        "frDocumentNumber": "2025-03137",
        "publishedAt": "2025-02-25",
        "issues": [
          {
            "issueKey": "immigrant_benefits",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Directed every agency to identify federally funded programs that let people in the country illegally receive benefits and to align them with the 1996 welfare law, and to tighten eligibility checks.",
            "rationale": "Section 2(a) directs each agency head to identify federally funded programs that permit illegal aliens to obtain any cash or non-cash public benefit and align them with the Personal Responsibility and Work Opportunity Reconciliation Act, and to enhance eligibility verification so benefits exclude any ineligible alien unlawfully present. Section 2(c) directs agencies to refer improper receipt of benefits to Justice and Homeland Security."
          },
          {
            "issueKey": "sanctuary_cities",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Directed agencies to ensure federal payments to states and localities do not subsidize illegal immigration or support sanctuary policies.",
            "rationale": "Section 2(a)(ii) directs agencies to ensure that federal payments to states and localities do not, by design or effect, 'facilitate the subsidization or promotion of illegal immigration, or abet so-called sanctuary policies that seek to shield illegal aliens from deportation'."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-25",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14218 document record, 90 FR 10581",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/25/2025-03137/ending-taxpayer-subsidization-of-open-borders",
            "note": "Signed 2025-02-19 and published 2025-02-25 at 90 FR 10581. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14242",
        "executiveOrderNumber": 14242,
        "title": "Improving Education Outcomes by Empowering Parents, States, and Communities",
        "actedAt": "2025-03-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/25/2025-05213/improving-education-outcomes-by-empowering-parents-states-and-communities",
        "sourceLabel": "Federal Register — Executive Order 14242, 90 FR 13679",
        "frCitation": "90 FR 13679",
        "frDocumentNumber": "2025-05213",
        "publishedAt": "2025-03-25",
        "issues": [
          {
            "issueKey": "states_federal_power",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Directed the Education Secretary to take all necessary steps to facilitate closing the Department of Education and return authority over education to states and local communities.",
            "rationale": "Section 2(a) directs the Secretary of Education, to the maximum extent appropriate and permitted by law, to 'take all necessary steps to facilitate the closure of the Department of Education and return authority over education to the States and local communities'. Section 1 says the Department's main functions 'can, and should, be returned to the States'."
          },
          {
            "issueKey": "end_dei",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Required that Education Department funds comply with the requirement to terminate programs labeled diversity, equity and inclusion or promoting gender ideology.",
            "rationale": "Section 2(b) directs the Secretary to ensure allocation of Department funds is subject to compliance with 'the requirement that any program or activity receiving Federal assistance terminate illegal discrimination obscured under the label diversity, equity, and inclusion or similar terms and programs promoting gender ideology'."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-25",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14242 document record, 90 FR 13679",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/25/2025-05213/improving-education-outcomes-by-empowering-parents-states-and-communities",
            "note": "Signed 2025-03-20 and published 2025-03-25 at 90 FR 13679. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14260",
        "executiveOrderNumber": 14260,
        "title": "Protecting American Energy From State Overreach",
        "actedAt": "2025-04-08",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/14/2025-06379/protecting-american-energy-from-state-overreach",
        "sourceLabel": "Federal Register — Executive Order 14260, 90 FR 15513",
        "frCitation": "90 FR 15513",
        "frDocumentNumber": "2025-06379",
        "publishedAt": "2025-04-14",
        "issues": [
          {
            "issueKey": "energy_production",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed the Attorney General to identify state and local laws that burden domestic energy production, including state climate laws, and to act to stop their enforcement.",
            "rationale": "Section 1 states the administration's commitment to 'unleashing American energy' by removing impediments to domestic oil, natural gas, coal, hydropower, geothermal, biofuel, critical mineral and nuclear resources, and criticizes state climate laws. Section 2 directs the Attorney General to identify state and local laws burdening energy and to recommend action to stop enforcement of those found illegal."
          },
          {
            "issueKey": "climate_action",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 70,
            "plain": "Targeted state climate change laws, carbon caps and climate damages suits as obstacles to domestic energy production.",
            "rationale": "Section 1 describes state 'climate change' laws, including New York's and Vermont's climate superfund laws and California's carbon caps, as burdens on American energy, and section 2 directs the Attorney General to identify and challenge such state laws."
          },
          {
            "issueKey": "states_federal_power",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 60,
            "plain": "Directed federal action against state energy and climate laws rather than letting those state choices stand.",
            "rationale": "Section 2 directs the Attorney General to identify state and local laws and causes of action affecting energy and to recommend presidential or legislative action 'necessary to stop the enforcement of State laws' identified as illegal, which cuts against letting a state's choice stand."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-14",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14260 document record, 90 FR 15513",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/14/2025-06379/protecting-american-energy-from-state-overreach",
            "note": "Signed 2025-04-08 and published 2025-04-14 at 90 FR 15513. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14315",
        "executiveOrderNumber": 14315,
        "title": "Ending Market Distorting Subsidies for Unreliable, Foreign-Controlled Energy Sources",
        "actedAt": "2025-07-07",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/07/10/2025-12961/ending-market-distorting-subsidies-for-unreliable-foreign-controlled-energy-sources",
        "sourceLabel": "Federal Register — Executive Order 14315, 90 FR 30821",
        "frCitation": "90 FR 30821",
        "frDocumentNumber": "2025-12961",
        "publishedAt": "2025-07-10",
        "issues": [
          {
            "issueKey": "climate_action",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed Treasury to strictly enforce the end of clean electricity tax credits for wind and solar, and Interior to remove preferences for wind and solar facilities.",
            "rationale": "Section 2 sets the policy to 'rapidly eliminate the market distortions and costs imposed on taxpayers by so-called green energy subsidies'. Section 3 directs the Treasury to strictly enforce termination of the clean electricity production and investment tax credits under sections 45Y and 48E for wind and solar facilities. Section 4 directs Interior to eliminate preferences for wind and solar compared with dispatchable sources."
          },
          {
            "issueKey": "energy_production",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Framed ending wind and solar subsidies as protecting affordable, reliable domestic energy and energy dominance.",
            "rationale": "Section 1 says subsidized wind and solar projects 'displace affordable, reliable, dispatchable domestic energy sources' and that ending the subsidies 'is vital to energy dominance'."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-07-10",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14315 document record, 90 FR 30821",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/07/10/2025-12961/ending-market-distorting-subsidies-for-unreliable-foreign-controlled-energy-sources",
            "note": "Signed 2025-07-07 and published 2025-07-10 at 90 FR 30821. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14321",
        "executiveOrderNumber": 14321,
        "title": "Ending Crime and Disorder on America's Streets",
        "actedAt": "2025-07-24",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/07/29/2025-14391/ending-crime-and-disorder-on-americas-streets",
        "sourceLabel": "Federal Register — Executive Order 14321, 90 FR 35817",
        "frCitation": "90 FR 35817",
        "frDocumentNumber": "2025-14391",
        "publishedAt": "2025-07-29",
        "issues": [
          {
            "issueKey": "homeless",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed federal action to encourage civil commitment of people with mental illness living on the streets, and to favor grant applicants that enforce bans on urban camping, loitering and open drug use.",
            "rationale": "Section 2 directs the Attorney General to seek reversal of precedents and consent decrees that impede civil commitment of people with mental illness living on the streets, and to help states adopt flexible commitment standards. Section 3 directs agencies to consider giving grant priority to jurisdictions that enforce prohibitions on open illicit drug use, urban camping, loitering and squatting. The key's chip includes keeping public spaces clear."
          },
          {
            "issueKey": "tough_on_crime",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Tied federal grants to enforcement against street disorder and directed support for encampment removal where public safety is at risk.",
            "rationale": "Section 1 says the administration 'will take a new approach focused on protecting public safety'. Section 3(b)(ii) directs the Attorney General to make Emergency Federal Law Enforcement Assistance funds available to support encampment removal where public safety is at risk."
          },
          {
            "issueKey": "health_mental",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Directed support for civil commitment, assisted outpatient treatment and mental health courts for people with serious mental illness or addiction.",
            "rationale": "Section 2 supports civil commitment and treatment of individuals with mental illness, and section 4 directs HHS to assist assisted outpatient treatment programs and directs the Attorney General to prioritize funding for drug courts and mental health courts."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-07-29",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14321 document record, 90 FR 35817",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/07/29/2025-14391/ending-crime-and-disorder-on-americas-streets",
            "note": "Signed 2025-07-24 and published 2025-07-29 at 90 FR 35817. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14341",
        "executiveOrderNumber": 14341,
        "title": "Prosecuting Burning of the American Flag",
        "actedAt": "2025-08-25",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/08/28/2025-16616/prosecuting-burning-of-the-american-flag",
        "sourceLabel": "Federal Register — Executive Order 14341, 90 FR 42127",
        "frCitation": "90 FR 42127",
        "frDocumentNumber": "2025-16616",
        "publishedAt": "2025-08-28",
        "issues": [
          {
            "issueKey": "flag_burning",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Directed the Attorney General to prioritize enforcement against flag desecration that violates content-neutral laws, and directed immigration consequences for foreign nationals who desecrate the flag.",
            "rationale": "Section 2(a) directs the Attorney General to 'prioritize the enforcement to the fullest extent possible of our Nation's criminal and civil laws against acts of American Flag desecration that violate applicable, content-neutral laws'. Section 2(c) directs vigorous prosecution and possible litigation to clarify First Amendment exceptions. Section 2(d) directs denial or revocation of visas and immigration benefits, or removal, for foreign nationals who engage in flag desecration where federal law permits."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-08-28",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14341 document record, 90 FR 42127",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/08/28/2025-16616/prosecuting-burning-of-the-american-flag",
            "note": "Signed 2025-08-25 and published 2025-08-28 at 90 FR 42127. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14342",
        "executiveOrderNumber": 14342,
        "title": "Taking Steps To End Cashless Bail To Protect Americans",
        "actedAt": "2025-08-25",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/08/28/2025-16618/taking-steps-to-end-cashless-bail-to-protect-americans",
        "sourceLabel": "Federal Register — Executive Order 14342, 90 FR 42129",
        "frCitation": "90 FR 42129",
        "frDocumentNumber": "2025-16618",
        "publishedAt": "2025-08-28",
        "issues": [
          {
            "issueKey": "bail_reform",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 100,
            "plain": "Directed the Attorney General to list jurisdictions that have substantially eliminated cash bail, and agencies to identify federal funds to those jurisdictions that may be suspended or terminated.",
            "rationale": "Section 1 states the policy that federal resources should not support jurisdictions with cashless bail policies. Section 2(a) directs the Attorney General to list jurisdictions that have substantially eliminated cash bail for certain offenses, and section 2(b) directs agencies to identify federal funds to those jurisdictions that may be suspended or terminated. The key's support pole is ending or limiting cash bail, so the order cuts against it."
          },
          {
            "issueKey": "tough_on_crime",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Pressed states and cities to keep cash bail so people charged with violent or other serious crimes stay detained before trial.",
            "rationale": "Section 1 says public safety 'requires incarcerating individuals whose pending criminal charges or criminal history demonstrate a clear ongoing risk to society' and that the administration will require policies 'incarcerating individuals who are known threats'."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-08-28",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14342 document record, 90 FR 42129",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/08/28/2025-16618/taking-steps-to-end-cashless-bail-to-protect-americans",
            "note": "Signed 2025-08-25 and published 2025-08-28 at 90 FR 42129. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14367",
        "executiveOrderNumber": 14367,
        "title": "Designating Fentanyl as a Weapon of Mass Destruction",
        "actedAt": "2025-12-15",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/12/18/2025-23417/designating-fentanyl-as-a-weapon-of-mass-destruction",
        "sourceLabel": "Federal Register — Executive Order 14367, 90 FR 59365",
        "frCitation": "90 FR 59365",
        "frDocumentNumber": "2025-23417",
        "publishedAt": "2025-12-18",
        "issues": [
          {
            "issueKey": "immig_fentanyl",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Designated illicit fentanyl and its core precursor chemicals as weapons of mass destruction and directed prosecutions, financial actions and military support against fentanyl trafficking.",
            "rationale": "Section 1 states: 'I hereby designate illicit fentanyl and its core precursor chemicals as Weapons of Mass Destruction (WMD).' Section 2 directs the Attorney General to pursue fentanyl trafficking investigations and prosecutions, State and Treasury to act against assets and financial institutions involved, and Homeland Security to identify fentanyl smuggling networks."
          },
          {
            "issueKey": "opioid_crisis",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Treated illicit fentanyl, which the order says has killed hundreds of thousands of Americans, as a weapon of mass destruction to be eliminated.",
            "rationale": "Section 1 notes that 'hundreds of thousands of Americans have died from fentanyl overdoses' and section 2 directs agencies to 'eliminate the threat of illicit fentanyl and its core precursor chemicals'. The link is to supply and trafficking rather than treatment funding."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-12-18",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14367 document record, 90 FR 59365",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/12/18/2025-23417/designating-fentanyl-as-a-weapon-of-mass-destruction",
            "note": "Signed 2025-12-15 and published 2025-12-18 at 90 FR 59365. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14370",
        "executiveOrderNumber": 14370,
        "title": "Increasing Medical Marijuana and Cannabidiol Research",
        "actedAt": "2025-12-18",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/12/23/2025-23846/increasing-medical-marijuana-and-cannabidiol-research",
        "sourceLabel": "Federal Register — Executive Order 14370, 90 FR 60541",
        "frCitation": "90 FR 60541",
        "frDocumentNumber": "2025-23846",
        "publishedAt": "2025-12-23",
        "issues": [
          {
            "issueKey": "cannabis_reform",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed the Attorney General to complete the rulemaking to move marijuana from Schedule I to Schedule III, and directed work with Congress on access to full-spectrum CBD products.",
            "rationale": "Section 2(a) directs the Attorney General to 'take all necessary steps to complete the rulemaking process related to rescheduling marijuana to Schedule III of the CSA in an expeditious manner in accordance with Federal law'. Section 2(b) directs work with Congress to update the definition of hemp-derived cannabinoid products to allow access to appropriate full-spectrum CBD products."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-12-23",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14370 document record, 90 FR 60541",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/12/23/2025-23846/increasing-medical-marijuana-and-cannabidiol-research",
            "note": "Signed 2025-12-18 and published 2025-12-23 at 90 FR 60541. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14376",
        "executiveOrderNumber": 14376,
        "title": "Stopping Wall Street From Competing With Main Street Homebuyers",
        "actedAt": "2026-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2026/01/23/2026-01424/stopping-wall-street-from-competing-with-main-street-homebuyers",
        "sourceLabel": "Federal Register — Executive Order 14376, 91 FR 3023",
        "frCitation": "91 FR 3023",
        "frDocumentNumber": "2026-01424",
        "publishedAt": "2026-01-23",
        "issues": [
          {
            "issueKey": "institutional_homebuyers",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Made it policy that large institutional investors should not buy single-family homes that families could otherwise purchase, and directed agencies to stop facilitating such purchases and to promote sales to owner-occupants.",
            "rationale": "Section 1 states: 'it is the policy of my Administration that large institutional investors should not buy single-family homes that could otherwise be purchased by families.' Section 3 directs agencies and government-sponsored enterprises to stop facilitating acquisition of such homes by large institutional investors and to promote sales to owner-occupants. Section 5 directs a legislative recommendation to codify the policy."
          },
          {
            "issueKey": "housing_first_time",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Aimed to keep starter homes available to families, especially first-time homebuyers, by limiting purchases by large investors.",
            "rationale": "Section 1 says homeownership has become out of reach 'especially first-time homebuyers' and that young families cannot compete for starter homes with Wall Street firms, and states the purpose of increasing 'the paths to homeownership'."
          },
          {
            "issueKey": "housing",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Sought to preserve the supply of single-family homes for American families and expand paths to homeownership.",
            "rationale": "Section 1 states the purpose 'to preserve the supply of single-family homes for American families and increase the paths to homeownership'."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2026-01-23",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14376 document record, 91 FR 3023",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/01/23/2026-01424/stopping-wall-street-from-competing-with-main-street-homebuyers",
            "note": "Signed 2026-01-20 and published 2026-01-23 at 91 FR 3023. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14407",
        "executiveOrderNumber": 14407,
        "title": "Realigning United States Core Childhood Vaccine Recommendations With Best Practices From Peer, Developed Countries",
        "actedAt": "2026-05-29",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2026/06/03/2026-11180/realigning-united-states-core-childhood-vaccine-recommendations-with-best-practices-from-peer",
        "sourceLabel": "Federal Register — Executive Order 14407, 91 FR 33575",
        "frCitation": "91 FR 33575",
        "frDocumentNumber": "2026-11180",
        "publishedAt": "2026-06-03",
        "issues": [
          {
            "issueKey": "medical_freedom",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Directed CDC and its vaccine advisory committee to review and update the childhood vaccine schedule toward peer-country practice, with flexibility for parents and doctors, while keeping recommended vaccines covered.",
            "rationale": "Section 1 says the administration is 'committed to protecting religious liberty and parental authority'. Section 2(b) directs CDC and ACIP to review the scientific assessment and update the childhood and adolescent vaccine schedule, considering 'ways to provide maximum flexibility to parents and doctors'. Section 2(c) says immunizations on the schedule should continue to be covered without cost sharing."
          },
          {
            "issueKey": "religious_liberty",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Directed agencies to fulfill legal obligations on religious freedom in childhood immunization actions.",
            "rationale": "Section 2(c) directs agencies to align immunization actions with the CDC schedule, 'including fulfilling all legal obligations with respect to parental authority, religious freedom, disability accommodations, and equal protection under the law'."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2026-06-03",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14407 document record, 91 FR 33575",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/06/03/2026-11180/realigning-united-states-core-childhood-vaccine-recommendations-with-best-practices-from-peer",
            "note": "Signed 2026-05-29 and published 2026-06-03 at 91 FR 33575. The register's disposition record for this document reads: 'See: EO 14420, August 10, 2026'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14438",
        "executiveOrderNumber": 14438,
        "title": "Decreasing Housing Costs for the American People",
        "actedAt": "2026-10-22",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2026/10/28/2026-22051/decreasing-housing-costs-for-the-american-people",
        "sourceLabel": "Federal Register — Executive Order 14438, 91 FR 68007",
        "frCitation": "91 FR 68007",
        "frDocumentNumber": "2026-22051",
        "publishedAt": "2026-10-28",
        "issues": [
          {
            "issueKey": "housing",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed pilot programs to cancel mortgage insurance proactively and cut title insurance costs on refinancing, lower USDA and VA direct loan rates, and set up a task force on manufactured housing.",
            "rationale": "Section 1 states the policy 'to reduce regulatory barriers to mortgage origination and costs impeding homeownership'. Section 2 directs a pilot for proactive cancellation of mortgage insurance. Section 4 directs expansion of a title acceptance program in lieu of lender's title insurance on eligible refinances, with savings passed to borrowers. Section 5 directs USDA and VA to reduce interest rates on direct single-family loans."
          },
          {
            "issueKey": "housing_build",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Created a task force to standardize permitting and approvals for manufactured and factory-built housing and remove federal requirements that slow them.",
            "rationale": "Section 3 establishes the Task Force on Manufactured Housing Innovation to recommend ways to eliminate federal requirements and duplicative reviews that impede manufactured and factory-built housing, and to evaluate incentives for state and local adoption of standardized permitting."
          },
          {
            "issueKey": "cost_living",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Targeted mortgage insurance, title insurance and loan costs that add to what households pay for housing.",
            "rationale": "Sections 2, 4 and 5 aim to reduce mortgage insurance, title insurance and direct loan interest costs for homeowners, which lowers a household's housing costs."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2026-10-28",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14438 document record, 91 FR 68007",
            "sourceUrl": "https://www.federalregister.gov/documents/2026/10/28/2026-22051/decreasing-housing-costs-for-the-american-people",
            "note": "Signed 2026-10-22 and published 2026-10-28 at 91 FR 68007. The register's disposition record for this document reads: 'See: EO 14394, March 13, 2026'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Presidential Memorandum, 90 FR 8247",
        "title": "Hiring Freeze",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/28/2025-01905/hiring-freeze",
        "sourceLabel": "Federal Register — Presidential Memorandum of January 20, 2025, 90 FR 8247",
        "frCitation": "90 FR 8247",
        "frDocumentNumber": "2025-01905",
        "publishedAt": "2025-01-28",
        "issues": [
          {
            "issueKey": "federal_workforce_cuts",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Froze hiring of federal civilian employees across the executive branch and ordered a plan to reduce the federal workforce through efficiency improvements and attrition.",
            "rationale": "The memorandum orders 'a freeze on the hiring of Federal civilian employees, to be applied throughout the executive branch' so that no vacant position may be filled and no new position created, with exceptions including military personnel and immigration enforcement, national security or public safety positions. It directs OMB, with OPM and the U.S. DOGE Service, to submit within 90 days a plan to reduce the size of the federal workforce through efficiency improvements and attrition."
          },
          {
            "issueKey": "doge",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Gave the U.S. DOGE Service a role in the plan to shrink the federal workforce.",
            "rationale": "The memorandum directs OMB to prepare the workforce reduction plan 'in consultation with the Director of OPM and the Administrator of the United States DOGE Service (USDS)'."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-28",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Presidential Memorandum of January 20, 2025 document record, 90 FR 8247",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/28/2025-01905/hiring-freeze",
            "note": "Signed 2025-01-20 and published 2025-01-28 at 90 FR 8247. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Presidential Memorandum, 90 FR 8753",
        "title": "The Mexico City Policy",
        "actedAt": "2025-01-24",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/03/2025-02176/the-mexico-city-policy",
        "sourceLabel": "Federal Register — Presidential Memorandum of January 24, 2025, 90 FR 8753",
        "frCitation": "90 FR 8753",
        "frDocumentNumber": "2025-02176",
        "publishedAt": "2025-02-03",
        "issues": [
          {
            "issueKey": "pro_life",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Reinstated the Mexico City Policy and extended it to global health assistance from all departments and agencies, barring U.S. funds for organizations that perform or promote abortion abroad.",
            "rationale": "The memorandum revokes the Presidential Memorandum of January 28, 2021 and reinstates the Presidential Memorandum of January 23, 2017 (The Mexico City Policy). It directs the Secretary of State to extend the reinstated requirements 'to global health assistance furnished by all departments or agencies' and to ensure taxpayer dollars do not fund organizations that support or manage a program of coercive abortion or involuntary sterilization."
          },
          {
            "issueKey": "usaid_foreign_aid",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Conditioned U.S. global health assistance, including aid administered by USAID, on compliance with the reinstated Mexico City Policy.",
            "rationale": "The memorandum is addressed to the Administrator of USAID among others and extends the policy to global health assistance furnished by all departments or agencies, conditioning foreign aid on not supporting abortion."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-03",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Presidential Memorandum of January 24, 2025 document record, 90 FR 8753",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/03/2025-02176/the-mexico-city-policy",
            "note": "Signed 2025-01-24 and published 2025-02-03 at 90 FR 8753. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Proclamation 10888",
        "title": "Guaranteeing the States Protection Against Invasion",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/29/2025-01951/guaranteeing-the-states-protection-against-invasion",
        "sourceLabel": "Federal Register — Proclamation 10888, 90 FR 8333",
        "frCitation": "90 FR 8333",
        "frDocumentNumber": "2025-01951",
        "publishedAt": "2025-01-29",
        "issues": [
          {
            "issueKey": "border_security",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Declared an invasion at the southern border and suspended entry of aliens engaged in it, directing Homeland Security to repel, repatriate or remove them.",
            "rationale": "The proclamation declares 'that an invasion is ongoing at the southern border'. Section 1 suspends entry of aliens engaged in the invasion, section 4 suspends their physical entry, and section 5 directs the Secretary of Homeland Security to 'take all appropriate action to repel, repatriate, or remove any alien engaged in the invasion'."
          },
          {
            "issueKey": "asylum_rules",
            "direction": "advances",
            "isPrimary": false,
            "weight": 80,
            "plain": "Barred aliens engaged in the invasion, and those who fail to provide medical and criminal background information before entering, from invoking asylum and other protections that would let them stay.",
            "rationale": "Section 2 restricts aliens engaged in the invasion from invoking INA provisions that would permit their continued presence, 'including, but not limited to, section 208 of the INA' (asylum). Section 3 applies the same restriction to aliens who fail to provide sufficient medical and criminal history information before entering."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-29",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Proclamation 10888 document record, 90 FR 8333",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/29/2025-01951/guaranteeing-the-states-protection-against-invasion",
            "note": "Signed 2025-01-20 and published 2025-01-29 at 90 FR 8333. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Proclamation 10903",
        "title": "Invocation of the Alien Enemies Act Regarding the Invasion of the United States by Tren de Aragua",
        "actedAt": "2025-03-14",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/20/2025-04865/invocation-of-the-alien-enemies-act-regarding-the-invasion-of-the-united-states-by-tren-de-aragua",
        "sourceLabel": "Federal Register — Proclamation 10903, 90 FR 13033",
        "frCitation": "90 FR 13033",
        "frDocumentNumber": "2025-04865",
        "publishedAt": "2025-03-20",
        "issues": [
          {
            "issueKey": "deportations",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Invoked the Alien Enemies Act against Tren de Aragua members, making Venezuelan members aged 14 or older who are not citizens or permanent residents subject to immediate apprehension, detention and removal.",
            "rationale": "Section 1 proclaims that Venezuelan citizens age 14 or older who are members of Tren de Aragua, are within the United States, and are not naturalized or lawful permanent residents 'are liable to be apprehended, restrained, secured, and removed as Alien Enemies'. Section 3 says they are subject to immediate apprehension, detention and removal, and section 4 directs the Attorney General and Homeland Security to carry that out."
          },
          {
            "issueKey": "immig_fentanyl",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Targeted Tren de Aragua, a designated foreign terrorist organization the proclamation ties to drug trafficking and the Venezuelan regime.",
            "rationale": "The proclamation describes Tren de Aragua as a designated Foreign Terrorist Organization that commits crimes including drug trafficking and operates with the Cartel de los Soles, and finds it is perpetrating an invasion of the United States."
          },
          {
            "issueKey": "venezuela_policy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Found that Tren de Aragua acts at the direction of the Maduro regime in Venezuela and used that finding to support removal of its members.",
            "rationale": "Section 1 finds that Tren de Aragua is undertaking hostile actions 'both directly and at the direction, clandestine or otherwise, of the Maduro regime in Venezuela'."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-20",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Proclamation 10903 document record, 90 FR 13033",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/20/2025-04865/invocation-of-the-alien-enemies-act-regarding-the-invasion-of-the-united-states-by-tren-de-aragua",
            "note": "Signed 2025-03-14 and published 2025-03-20 at 90 FR 13033. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "directive",
        "documentId": "Proclamation 10949",
        "title": "Restricting the Entry of Foreign Nationals To Protect the United States From Foreign Terrorists and Other National Security and Public Safety Threats",
        "actedAt": "2025-06-04",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/06/10/2025-10669/restricting-the-entry-of-foreign-nationals-to-protect-the-united-states-from-foreign-terrorists-and",
        "sourceLabel": "Federal Register — Proclamation 10949, 90 FR 24497",
        "frCitation": "90 FR 24497",
        "frDocumentNumber": "2025-10669",
        "publishedAt": "2025-06-10",
        "issues": [
          {
            "issueKey": "border_security",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Fully suspended entry of nationals of twelve countries and partially suspended entry of nationals of seven more, citing deficient screening and vetting.",
            "rationale": "Section 2 fully suspends entry of nationals of countries of identified concern as immigrants and nonimmigrants, and section 3 partially suspends entry for nationals of other listed countries, subject to exceptions and waivers in section 5. The proclamation cites deficiencies in screening, vetting and information sharing."
          },
          {
            "issueKey": "travel_tourism",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 40,
            "plain": "Suspended immigrant and nonimmigrant entry, including visitor visas, for nationals of the listed countries.",
            "rationale": "Sections 2 and 3 suspend entry of nationals of listed countries as immigrants and, fully or for B-1/B-2 visitor and student visas, as nonimmigrants, which restricts travel to the United States from those countries."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-06-10",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Proclamation 10949 document record, 90 FR 24497",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/06/10/2025-10669/restricting-the-entry-of-foreign-nationals-to-protect-the-united-states-from-foreign-terrorists-and",
            "note": "Signed 2025-06-04 and published 2025-06-10 at 90 FR 24497. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "vetoed_law",
        "documentId": "H.R. 131 (119th Congress)",
        "measureNumber": "H.R. 131",
        "congress": 119,
        "chamber": "house",
        "title": "Finish the Arkansas Valley Conduit Act",
        "actedAt": "2025-12-29",
        "term": "47",
        "sourceUrl": "https://www.congress.gov/bill/119th-congress/house-bill/131",
        "sourceLabel": "Congress.gov — H.R. 131, 119th Congress",
        "issues": [
          {
            "issueKey": "water_storage",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Vetoed a bill that would have eased repayment for the Arkansas Valley Conduit, a pipeline delivering water from Pueblo Reservoir to communities in Colorado's Arkansas River Valley.",
            "rationale": "The direction recorded here describes the MEASURE, not the action taken against it. H.R. 131 reduces payments that communities in the Arkansas River Valley must pay the Bureau of Reclamation for construction of the Arkansas Valley Conduit, a pipeline delivering water from Pueblo Reservoir, by removing interest payments and extending repayment to a 100-year term. Easing the financing of a water delivery pipeline advances water storage and infrastructure; the record engine inverts a blocking action so the veto itself reads against it."
          },
          {
            "issueKey": "rural_ag",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Vetoed a bill lowering what rural Arkansas Valley communities in Colorado owe for their water pipeline.",
            "rationale": "The direction recorded here describes the MEASURE. By reducing repayment costs for rural communities served by the conduit, the bill supports rural communities; the record engine inverts a blocking action so the veto itself reads against it."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2026-01-08",
            "authority": "The House of Representatives, on the question of passage notwithstanding the objections of the President",
            "basis": "congressional_action_record",
            "sourceLabel": "Congress.gov — H.R. 131, 119th Congress, legislative action history",
            "sourceUrl": "https://www.congress.gov/bill/119th-congress/house-bill/131/all-actions",
            "note": "The bill was vetoed by the President on December 29, 2025, and the veto message was printed as House Document 119-119. On January 8, 2026 the House took up passage notwithstanding the President's objections and did not reach the two-thirds Article I, section 7 requires, failing 248 to 177 with 1 present. The bill therefore did not become law. This states what Congress did with the returned bill and says nothing about any challenge to the veto."
          }
        ]
      },
      {
        "actionClass": "vetoed_law",
        "documentId": "H.R. 504 (119th Congress)",
        "measureNumber": "H.R. 504",
        "congress": 119,
        "chamber": "house",
        "title": "Miccosukee Reserved Area Amendments Act",
        "actedAt": "2025-12-29",
        "term": "47",
        "sourceUrl": "https://www.congress.gov/bill/119th-congress/house-bill/504",
        "sourceLabel": "Congress.gov — H.R. 504, 119th Congress",
        "issues": [
          {
            "issueKey": "tribal_consultation",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Vetoed a bill expanding the Miccosukee Reserved Area to include the Osceola Camp in Everglades National Park and directing flood protection for structures there.",
            "rationale": "The direction recorded here describes the MEASURE, not the action taken against it. H.R. 504 amends the Miccosukee Reserved Area Act to expand the Miccosukee Reserved Area to include a portion of Everglades National Park known as Osceola Camp, and directs the Department of the Interior, in consultation with the Miccosukee Tribe of Indians, to protect structures within the Osceola Camp from flooding. Expanding tribal land and protecting tribal structures advances tribal sovereignty and protection of tribal land; the record engine inverts a blocking action so the veto itself reads against it."
          },
          {
            "issueKey": "disaster_resilience",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Vetoed a bill directing federal action to protect structures in the Osceola Camp from flooding.",
            "rationale": "The direction recorded here describes the MEASURE. The bill directs the Interior Department to carry out activities to protect structures within the Osceola Camp from flooding, which advances flood resilience; the record engine inverts a blocking action so the veto itself reads against it."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2026-01-08",
            "authority": "The House of Representatives, on the question of passage notwithstanding the objections of the President",
            "basis": "congressional_action_record",
            "sourceLabel": "Congress.gov — H.R. 504, 119th Congress, legislative action history",
            "sourceUrl": "https://www.congress.gov/bill/119th-congress/house-bill/504/all-actions",
            "note": "The bill was vetoed by the President on December 29, 2025, and the veto message was printed as House Document 119-120. On January 8, 2026 the House took up passage notwithstanding the President's objections and did not reach the two-thirds Article I, section 7 requires, failing 236 to 188. The bill therefore did not become law. This states what Congress did with the returned bill and says nothing about any challenge to the veto."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14147",
        "executiveOrderNumber": 14147,
        "title": "Ending the Weaponization of the Federal Government",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/28/2025-01900/ending-the-weaponization-of-the-federal-government",
        "sourceLabel": "Federal Register — Executive Order 14147, 90 FR 8235",
        "frCitation": "90 FR 8235",
        "frDocumentNumber": "2025-01900",
        "publishedAt": "2025-01-28",
        "issues": [
          {
            "issueKey": "justice_balance",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Ordered reviews of federal law enforcement and intelligence activity over the prior administration to identify and correct weaponization against perceived political opponents.",
            "rationale": "Section 2 makes it policy to identify and correct past misconduct related to the weaponization of law enforcement and the Intelligence Community. Section 3 directs the Attorney General and the Director of National Intelligence to review those activities and recommend remedial actions."
          },
          {
            "issueKey": "free_speech",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Directed a review of enforcement actions aimed at people who spoke out against the prior administration, including parents protesting at school board meetings.",
            "rationale": "Section 1 says activities directed at parents protesting at school board meetings and Americans who spoke out against the prior administration appeared contrary to constitutionally protected rights, and the order sets a process to correct that weaponization."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-28",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14147 document record, 90 FR 8235",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/28/2025-01900/ending-the-weaponization-of-the-federal-government",
            "note": "Signed 2025-01-20 and published 2025-01-28 at 90 FR 8235. The register's disposition record for this document reads: 'See: EO 14230, March 6, 2025; EO 14237, March 14, 2025; EO 14246, March 25, 2025; EO 14263, April 9, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14148",
        "executiveOrderNumber": 14148,
        "title": "Initial Rescissions of Harmful Executive Orders and Actions",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/28/2025-01901/initial-rescissions-of-harmful-executive-orders-and-actions",
        "sourceLabel": "Federal Register — Executive Order 14148, 90 FR 8237",
        "frCitation": "90 FR 8237",
        "frDocumentNumber": "2025-01901",
        "publishedAt": "2025-01-28",
        "issues": [
          {
            "issueKey": "end_dei",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Revoked prior orders that embedded diversity, equity, and inclusion programs across the federal government and directed agencies to end implementation of that ideology.",
            "rationale": "Section 1 criticizes the injection of diversity, equity, and inclusion into federal institutions. Section 2 revokes Executive Orders 13985, 14035, and 14091, among others. Section 3 directs agency heads to end federal implementation of DEI ideology."
          },
          {
            "issueKey": "climate_action",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 80,
            "plain": "Revoked prior climate orders and memoranda, including orders on the climate crisis, climate-related financial risk, and clean cars and trucks.",
            "rationale": "Section 1 says climate extremism overburdened businesses. Section 2 revokes Executive Orders 13990, 14008, 14027, 14030, 14037, 14057, and 14082, and withdraws outer continental shelf leasing restrictions tied to climate policy."
          },
          {
            "issueKey": "border_security",
            "direction": "advances",
            "isPrimary": false,
            "weight": 75,
            "plain": "Revoked prior immigration orders that the order said had opened the borders, including the revision of civil immigration enforcement policies.",
            "rationale": "Section 1 says orders to open the borders endangered the American people. Section 2 revokes Executive Order 13993 on civil immigration enforcement policies and priorities and related migration orders."
          },
          {
            "issueKey": "asylum_rules",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Revoked the prior order creating a regional migration framework and safe and orderly processing of asylum seekers at the border.",
            "rationale": "Section 2(u) revokes Executive Order 14010, which created a regional framework to manage migration and provide safe and orderly processing of asylum seekers at the United States border."
          },
          {
            "issueKey": "lgbtq_rights",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 70,
            "plain": "Revoked orders that barred discrimination on the basis of gender identity or sexual orientation and that advanced equality for LGBTQ individuals.",
            "rationale": "Section 2 revokes Executive Order 13988 on preventing discrimination on the basis of gender identity or sexual orientation, Executive Order 14021, Executive Order 14020 establishing the Gender Policy Council, and Executive Order 14075."
          },
          {
            "issueKey": "civil_service_control",
            "direction": "advances",
            "isPrimary": false,
            "weight": 65,
            "plain": "Revoked the prior order protecting the federal workforce and later succession designations for personnel offices.",
            "rationale": "Section 2(o) revokes Executive Order 14003, Protecting the Federal Workforce, and later items revoke designation memoranda for acting personnel officials."
          },
          {
            "issueKey": "private_prisons",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Revoked the prior order that directed an end to the use of privately operated criminal detention facilities.",
            "rationale": "Section 2(q) revokes Executive Order 14006, Reforming Our Incarceration System To Eliminate the Use of Privately Operated Criminal Detention Facilities."
          },
          {
            "issueKey": "offshore_drilling",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Revoked memoranda that had withdrawn outer continental shelf areas from oil or natural gas leasing.",
            "rationale": "Section 2(ccc), 2(vvv), and 2(www) revoke presidential memoranda withdrawing areas of the outer continental shelf from oil or gas leasing."
          },
          {
            "issueKey": "energy_production",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Revoked climate and leasing actions that limited oil and gas development and federal sustainability rules favoring clean energy.",
            "rationale": "Section 2 revokes climate orders and the memoranda withdrawing outer continental shelf areas from oil or natural gas leasing, restoring room for domestic energy leasing."
          },
          {
            "issueKey": "ev_mandates",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 60,
            "plain": "Revoked the prior order strengthening American leadership in clean cars and trucks.",
            "rationale": "Section 2(kk) revokes Executive Order 14037, Strengthening American Leadership in Clean Cars and Trucks."
          },
          {
            "issueKey": "health_drug_prices",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 55,
            "plain": "Revoked the prior order on lowering prescription drug costs for Americans.",
            "rationale": "Section 2(zz) revokes Executive Order 14087, Lowering Prescription Drug Costs for Americans."
          },
          {
            "issueKey": "healthcare",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 55,
            "plain": "Revoked prior orders strengthening Medicaid and the Affordable Care Act and expanding access to health coverage.",
            "rationale": "Section 2(t) revokes Executive Order 14009, Strengthening Medicaid and the Affordable Care Act, and section 2(uu) revokes Executive Order 14070 on access to affordable health coverage."
          },
          {
            "issueKey": "voting_access",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 60,
            "plain": "Revoked the prior order promoting access to the ballot.",
            "rationale": "Section 2(aa) revokes Executive Order 14019, Promoting Access to the Ballot."
          },
          {
            "issueKey": "ai_regulation",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 65,
            "plain": "Revoked the prior order on safe, secure, and trustworthy development and use of artificial intelligence.",
            "rationale": "Section 2(ggg) revokes Executive Order 14110, Safe, Secure, and Trustworthy Development and Use of Artificial Intelligence."
          },
          {
            "issueKey": "pandemic_preparedness",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 55,
            "plain": "Revoked prior COVID-19 response orders, including orders organizing the pandemic response and establishing a testing board.",
            "rationale": "Section 2 revokes Executive Orders 13987, 13995, 13996, 13997, and 14002 on the COVID-19 response, testing, treatment, and pandemic relief."
          },
          {
            "issueKey": "police_reform",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 55,
            "plain": "Revoked the prior order advancing accountable policing and criminal justice practices.",
            "rationale": "Section 2(vv) revokes Executive Order 14074, Advancing Effective, Accountable Policing and Criminal Justice Practices To Enhance Public Trust and Public Safety."
          },
          {
            "issueKey": "immig_legal",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 50,
            "plain": "Revoked prior orders restoring legal immigration systems and rebuilding refugee resettlement programs.",
            "rationale": "Section 2(w) revokes Executive Order 14012 on legal immigration systems, and section 2(x) revokes Executive Order 14013 on refugee resettlement."
          },
          {
            "issueKey": "medical_freedom",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Revoked the prior order on moving beyond COVID-19 vaccination requirements for federal workers, as part of unwinding pandemic mandates.",
            "rationale": "Section 2(fff) revokes Executive Order 14099, Moving Beyond COVID-19 Vaccination Requirements for Federal Workers."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-28",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14148 document record, 90 FR 8237",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/28/2025-01901/initial-rescissions-of-harmful-executive-orders-and-actions",
            "note": "Signed 2025-01-20 and published 2025-01-28 at 90 FR 8237. The register's disposition record for this document reads: 'Revokes: EO 13985, January 20, 2021; EO 13986, January 20, 2021; EO 13987, January 20, 2021; EO 13988, January 20, 2021; EO 13989, January 20, 2021; EO 13990, January 20, 2021; EO 13992, January 20, 2021; EO 13993, January 20, 2021; EO 13995, January 21, 2021; EO 13996, January 21, 2021; EO 13997, January 21, 2021; EO 13999, January 21, 2021; EO 14000, January 21, 2021; EO 14002, January 22, 2021; EO 14003, January 22, 2021; EO 14004, January 25, 2021; EO 14006, January 26, 2021; EO 14007, January 27, 2021; EO 14008, January 27, 2021; EO 14009, January 28, 2021; EO 14010, February 2, 2021; EO 14011, February 2, 2021; EO 14012, February 2, 2021; EO 14013, February 4, 2021; EO 14015, February 14, 2021; EO 14018, February 24, 2021; EO 14019, March 7, 2021; EO 14020, March 8, 2021; EO 14021, March 8, 2021; EO 14022, April 1, 2021; EO 14023, April 9, 2021; EO 14027, May 7, 2021; EO 14029, May 14, 2021; EO 14030, May 20, 2021; EO 14031, May 28, 2021; EO 14035, June 25, 2021; EO 14037, August 5, 2021; EO 14044; EO 14045, September 13, 2021; EO 14049, October 11, 2021; EO 14050, October 19, 2021; EO 14052, November 15, 2021; EO 14055, November 18, 2021; EO 14057, December 8, 2021; EO 14060, December 15, 2021; EO 14069, March 15, 2022; EO 14070, April 5, 2022; EO 14074, May 25, 2022; EO 14075, June 15, 2022; EO 14082, September 12, 2022; EO 14084, September 30, 2022; EO 14087, October 14, 2022; EO 14089, December 13, 2022; EO 14091, February 16, 2023; Memo. of March 13, 2023; EO 14094, April 6, 2023; EO 14096, April 21, 2023; EO 14099, May 9, 2023; EO 14110, October 30, 2023; EO 14115, February 1, 2024; EO 14124, July 17, 2024; EO 14134, January 3, 2025; EO 14135, January 3, 2025; EO 14136, January 3, 2025; EO 14137, January 3, 2025; EO 14138, January 3, 2025; EO 14139, January 3, 2025; Memo. of January 3, 2025; Memo. of January 3, 2025; Memo. of January 3, 2025; Memo. of January 3, 2025; Memo. of January 3, 2025; Memo. of January 3, 2025; Memo. of January 6, 2025; Memo. of January 6, 2025; Memo. of January 14, 2025; Memo. of January 14, 2025; EO 14143, January 16, 2025 See: EO 14183, January 27, 2025; EO 14248, March 25, 2025; Memo of July 15, 2025; Notice of March 24, 2026 (91 FR 15511)'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14152",
        "executiveOrderNumber": 14152,
        "title": "Holding Former Government Officials Accountable for Election Interference and Improper Disclosure of Sensitive Governmental Information",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/29/2025-01954/holding-former-government-officials-accountable-for-election-interference-and-improper-disclosure-of",
        "sourceLabel": "Federal Register — Executive Order 14152, 90 FR 8343",
        "frCitation": "90 FR 8343",
        "frDocumentNumber": "2025-01954",
        "publishedAt": "2025-01-29",
        "issues": [
          {
            "issueKey": "election_integrity",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Revoked security clearances of former intelligence officials tied to the 2020 laptop letter and of John Bolton, and ordered a review of intelligence involvement in that episode.",
            "rationale": "Section 1 says the letter discredited reporting on the laptop and that classified information in a memoir risked exposure. Section 3 directs the Director of National Intelligence to revoke those clearances and report on preventing intelligence personnel from influencing domestic elections."
          },
          {
            "issueKey": "gov_transparency",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Set a policy against public disclosure of classified information in memoirs published for personal gain, as part of accountability for sensitive government information.",
            "rationale": "Section 2(c) states that classified information should not be publicly disclosed in memoirs, especially those published for personal monetary gain, and the order revokes Bolton's clearance over that disclosure."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-29",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14152 document record, 90 FR 8343",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/29/2025-01954/holding-former-government-officials-accountable-for-election-interference-and-improper-disclosure-of",
            "note": "Signed 2025-01-20 and published 2025-01-29 at 90 FR 8343. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14158",
        "executiveOrderNumber": 14158,
        "title": "Establishing and Implementing the President's \"Department of Government Efficiency\"",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/29/2025-02005/establishing-and-implementing-the-presidents-department-of-government-efficiency",
        "sourceLabel": "Federal Register — Executive Order 14158, 90 FR 8441",
        "frCitation": "90 FR 8441",
        "frDocumentNumber": "2025-02005",
        "publishedAt": "2025-01-29",
        "issues": [
          {
            "issueKey": "doge",
            "direction": "advances",
            "isPrimary": true,
            "weight": 100,
            "plain": "Established the Department of Government Efficiency by renaming the United States Digital Service and creating agency DOGE teams to carry out the DOGE agenda.",
            "rationale": "Section 1 establishes the Department of Government Efficiency. Section 3 renames the United States Digital Service as the United States DOGE Service and requires each agency to establish a DOGE Team."
          },
          {
            "issueKey": "gov_waste",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Directed a software modernization initiative to improve the quality and efficiency of government-wide technology systems.",
            "rationale": "Section 4 directs the USDS Administrator to commence a Software Modernization Initiative to improve the quality and efficiency of government-wide software, networks, and information technology systems."
          },
          {
            "issueKey": "tech_innovation",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Ordered modernization of federal software, network infrastructure, and information technology to raise governmental efficiency.",
            "rationale": "Section 4(a) directs work to improve government-wide software, promote interoperability, ensure data integrity, and facilitate responsible data collection."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-29",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14158 document record, 90 FR 8441",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/29/2025-02005/establishing-and-implementing-the-presidents-department-of-government-efficiency",
            "note": "Signed 2025-01-20 and published 2025-01-29 at 90 FR 8441. The register's disposition record for this document reads: 'See: EO 14210, February 11, 2025; EO 14219, February 19, 2025; EO 14222, February 26, 2025; EO 14270, April 9, 2025; EO 14300, May 23, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14161",
        "executiveOrderNumber": 14161,
        "title": "Protecting the United States From Foreign Terrorists and Other National Security and Public Safety Threats",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/30/2025-02009/protecting-the-united-states-from-foreign-terrorists-and-other-national-security-and-public-safety",
        "sourceLabel": "Federal Register — Executive Order 14161, 90 FR 8451",
        "frCitation": "90 FR 8451",
        "frDocumentNumber": "2025-02009",
        "publishedAt": "2025-01-30",
        "issues": [
          {
            "issueKey": "border_security",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Ordered maximum vetting of aliens seeking admission or already present, and a report identifying countries whose screening gaps could warrant suspending admissions.",
            "rationale": "Section 2 directs restored screening baselines and vetting to the maximum degree possible. It also requires a report on countries whose deficient vetting could warrant a partial or full suspension of admission under the immigration statute."
          },
          {
            "issueKey": "deportations",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Directed immediate steps to exclude or remove aliens identified as security or public-safety threats when that information supports exclusion or removal.",
            "rationale": "Section 2(c) directs the Secretary of Homeland Security to take immediate steps to exclude or remove any alien described in the screening report unless doing so would inhibit a significant investigation or harm national security."
          },
          {
            "issueKey": "asylum_rules",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Required safeguards so refugees and stateless people are not admitted without stringent identity checks beyond those used for other applicants.",
            "rationale": "Section 3(b) directs officials to ensure safeguards prevent any refugee or stateless individual from being admitted without stringent identification verification."
          },
          {
            "issueKey": "immig_legal",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 50,
            "plain": "Directed evaluation of visa programs to ensure they are not used by hostile actors, tightening scrutiny of legal admission channels.",
            "rationale": "Section 3(c) directs evaluation of all visa programs to ensure they are not used by foreign nation-states or hostile actors to harm United States interests."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-30",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14161 document record, 90 FR 8451",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/30/2025-02009/protecting-the-united-states-from-foreign-terrorists-and-other-national-security-and-public-safety",
            "note": "Signed 2025-01-20 and published 2025-01-30 at 90 FR 8451. The register's disposition record for this document reads: 'See: Proc. 10949, June 4, 2025; Proc. 10949, June 4, 2025; Presidential Determination 2025-13, September 30, 2025; Proc. 10998, December 16, 2025; Presidential Determination 2026-14, May 21, 2026; Presidential Determination 2026-24, September 25, 2026'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14166",
        "executiveOrderNumber": 14166,
        "title": "Application of Protecting Americans From Foreign Adversary Controlled Applications Act to TikTok",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/30/2025-02087/application-of-protecting-americans-from-foreign-adversary-controlled-applications-act-to-tiktok",
        "sourceLabel": "Federal Register — Executive Order 14166, 90 FR 8611",
        "frCitation": "90 FR 8611",
        "frDocumentNumber": "2025-02087",
        "publishedAt": "2025-01-30",
        "issues": [
          {
            "issueKey": "tiktok_ban",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 90,
            "plain": "Instructed the Attorney General not to enforce the foreign-adversary applications law against TikTok for 75 days, to avoid an abrupt shutdown while national security concerns were reviewed.",
            "rationale": "Section 1 says the administration intends to pursue a resolution that protects national security while saving a platform used by 170 million Americans. Section 2 orders the Attorney General not to enforce the Act for 75 days and not to penalize covered conduct during that period."
          },
          {
            "issueKey": "china_policy",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 55,
            "plain": "Paused enforcement of the law aimed at TikTok and ByteDance, its China-based parent, while the administration reviewed the national security concerns.",
            "rationale": "Section 1 describes the Act as regulating applications operated by TikTok and ByteDance on national security grounds, and section 2 pauses enforcement so a resolution can be negotiated."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-30",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14166 document record, 90 FR 8611",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/30/2025-02087/application-of-protecting-americans-from-foreign-adversary-controlled-applications-act-to-tiktok",
            "note": "Signed 2025-01-20 and published 2025-01-30 at 90 FR 8611. The register's disposition record for this document reads: 'See: EO 14258, April 4, 2025; EO 14310, June 19, 2025; EO 14350, September 16, 2025; EO 14352, September 25, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14167",
        "executiveOrderNumber": 14167,
        "title": "Clarifying the Military's Role in Protecting the Territorial Integrity of the United States",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/30/2025-02089/clarifying-the-militarys-role-in-protecting-the-territorial-integrity-of-the-united-states",
        "sourceLabel": "Federal Register — Executive Order 14167, 90 FR 8613",
        "frCitation": "90 FR 8613",
        "frDocumentNumber": "2025-02089",
        "publishedAt": "2025-01-30",
        "issues": [
          {
            "issueKey": "border_security",
            "direction": "advances",
            "isPrimary": true,
            "weight": 95,
            "plain": "Assigned Northern Command the mission to seal the borders and directed planning for steady southern border security against unlawful migration and smuggling.",
            "rationale": "Section 3 directs a revision of the Unified Command Plan assigning USNORTHCOM the mission to seal the borders, and adds planning requirements for steady-state southern border security."
          },
          {
            "issueKey": "strong_defense",
            "direction": "advances",
            "isPrimary": false,
            "weight": 75,
            "plain": "Directed the armed forces to prioritize protection of territorial integrity along the national borders, including through command planning.",
            "rationale": "Section 2 makes it policy that the armed forces prioritize protection of sovereignty and territorial integrity along the national borders."
          },
          {
            "issueKey": "immig_fentanyl",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Directed military planning to repel narcotics trafficking, human smuggling, and trafficking at the borders.",
            "rationale": "Section 3 lists narcotics trafficking, human smuggling and trafficking, and other criminal activities among the threats the Northern Command mission is to repel."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-30",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14167 document record, 90 FR 8613",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/30/2025-02089/clarifying-the-militarys-role-in-protecting-the-territorial-integrity-of-the-united-states",
            "note": "Signed 2025-01-20 and published 2025-01-30 at 90 FR 8613. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14170",
        "executiveOrderNumber": 14170,
        "title": "Reforming the Federal Hiring Process and Restoring Merit to Government Service",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/30/2025-02094/reforming-the-federal-hiring-process-and-restoring-merit-to-government-service",
        "sourceLabel": "Federal Register — Executive Order 14170, 90 FR 8621",
        "frCitation": "90 FR 8621",
        "frDocumentNumber": "2025-02094",
        "publishedAt": "2025-01-30",
        "issues": [
          {
            "issueKey": "civil_service_control",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Ordered a federal hiring plan focused on merit, skill, and shorter time-to-hire, and barred hiring based on race, sex, or religion.",
            "rationale": "Section 2 directs a Federal Hiring Plan that prioritizes merit and skill, prevents hiring based on race, sex, or religion, and decreases time-to-hire to under 80 days."
          },
          {
            "issueKey": "end_dei",
            "direction": "advances",
            "isPrimary": false,
            "weight": 75,
            "plain": "Rejected hiring based on equity preferences or gender identity and directed recruitment around merit and constitutional commitment.",
            "rationale": "Section 1 says federal hiring should not be based on commitment to racial discrimination under the guise of equity or to gender identity over sex."
          },
          {
            "issueKey": "doge",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Directed that the hiring plan be developed in consultation with the Department of Government Efficiency and that agencies use its advice.",
            "rationale": "Section 2(a) includes the Administrator of the Department of Government Efficiency among the officials consulted on the Federal Hiring Plan, and section 2(d) calls for DOGE advice on human resources practices."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-30",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14170 document record, 90 FR 8621",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/30/2025-02094/reforming-the-federal-hiring-process-and-restoring-merit-to-government-service",
            "note": "Signed 2025-01-20 and published 2025-01-30 at 90 FR 8621. The register's disposition record for this document reads: 'See: EO 14210, February 11, 2025; EO 14356, October 15, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14172",
        "executiveOrderNumber": 14172,
        "title": "Restoring Names That Honor American Greatness",
        "actedAt": "2025-01-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/31/2025-02096/restoring-names-that-honor-american-greatness",
        "sourceLabel": "Federal Register — Executive Order 14172, 90 FR 8629",
        "frCitation": "90 FR 8629",
        "frDocumentNumber": "2025-02096",
        "publishedAt": "2025-01-31",
        "issues": [
          {
            "issueKey": "america_first",
            "direction": "advances",
            "isPrimary": true,
            "weight": 70,
            "plain": "Directed restoration of the name Mount McKinley and renaming of the Gulf of Mexico as the Gulf of America, and set a naming policy honoring American figures.",
            "rationale": "Section 3 directs the Secretary of the Interior to reinstate the name Mount McKinley. Section 4 directs renaming the covered continental shelf area as the Gulf of America. Section 1 sets a policy that national treasures honor American heroes."
          },
          {
            "issueKey": "civics_education",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Set a policy that naming of national treasures should honor American heroes so future generations celebrate that heritage.",
            "rationale": "Section 1 says it is in the national interest to promote the heritage of the Nation and ensure future generations celebrate the legacy of American heroes."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-31",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14172 document record, 90 FR 8629",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/31/2025-02096/restoring-names-that-honor-american-greatness",
            "note": "Signed 2025-01-20 and published 2025-01-31 at 90 FR 8629. The register's disposition record for this document reads: 'See: EO 14422, August 27, 2026'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14174",
        "executiveOrderNumber": 14174,
        "title": "Revocation of Certain Executive Orders",
        "actedAt": "2025-01-21",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/31/2025-02098/revocation-of-certain-executive-orders",
        "sourceLabel": "Federal Register — Executive Order 14174, 90 FR 8637",
        "frCitation": "90 FR 8637",
        "frDocumentNumber": "2025-02098",
        "publishedAt": "2025-01-31",
        "issues": [
          {
            "issueKey": "medical_freedom",
            "direction": "advances",
            "isPrimary": true,
            "weight": 95,
            "plain": "Revoked the COVID-19 vaccination requirement for federal employees and the COVID safety protocols for federal contractors.",
            "rationale": "Section 1 revokes Executive Order 14042, Ensuring Adequate COVID Safety Protocols for Federal Contractors, and Executive Order 14043, Requiring Coronavirus Disease 2019 Vaccination for Federal Employees."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-31",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14174 document record, 90 FR 8637",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/31/2025-02098/revocation-of-certain-executive-orders",
            "note": "Signed 2025-01-21 and published 2025-01-31 at 90 FR 8637. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14175",
        "executiveOrderNumber": 14175,
        "title": "Designation of Ansar Allah as a Foreign Terrorist Organization",
        "actedAt": "2025-01-22",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/31/2025-02103/designation-of-ansar-allah-as-a-foreign-terrorist-organization",
        "sourceLabel": "Federal Register — Executive Order 14175, 90 FR 8639",
        "frCitation": "90 FR 8639",
        "frDocumentNumber": "2025-02103",
        "publishedAt": "2025-01-31",
        "issues": [
          {
            "issueKey": "yemen_policy",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Started the process of designating Ansar Allah, the Houthis, as a foreign terrorist organization and directed review of aid partners in Yemen tied to that group.",
            "rationale": "Section 3 directs a report and action on designating Ansar Allah as a foreign terrorist organization, and directs USAID to review and terminate Yemen projects tied to payments to the group."
          },
          {
            "issueKey": "israel_support",
            "direction": "advances",
            "isPrimary": false,
            "weight": 65,
            "plain": "Cited Houthi attacks on Israel and partners as part of the basis for moving toward a terrorist designation.",
            "rationale": "Section 1 notes more than 300 projectiles fired at Israel since October 2023 and attacks on regional partners, and section 2 sets a policy to eliminate Ansar Allah's capabilities."
          },
          {
            "issueKey": "iran_policy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Identified Iran's Revolutionary Guard Quds Force as arming and training the Houthis in the order that starts their terrorist designation.",
            "rationale": "Section 1 says Ansar Allah is supported by Iran's Islamic Revolutionary Guard Corps Quds Force, which arms and trains terrorist organizations."
          },
          {
            "issueKey": "usaid_foreign_aid",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Directed USAID to review Yemen partners and terminate projects, grants, or contracts tied to Ansar Allah.",
            "rationale": "Section 3(c) and 3(d) direct the USAID Administrator to identify entities with relationships to Ansar Allah and take appropriate action to terminate those projects, grants, or contracts."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-31",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14175 document record, 90 FR 8639",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/31/2025-02103/designation-of-ansar-allah-as-a-foreign-terrorist-organization",
            "note": "Signed 2025-01-22 and published 2025-01-31 at 90 FR 8639. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14176",
        "executiveOrderNumber": 14176,
        "title": "Declassification of Records Concerning the Assassinations of President John F. Kennedy, Senator Robert F. Kennedy, and the Reverend Dr. Martin Luther King, Jr.",
        "actedAt": "2025-01-23",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/31/2025-02116/declassification-of-records-concerning-the-assassinations-of-president-john-f-kennedy-senator-robert",
        "sourceLabel": "Federal Register — Executive Order 14176, 90 FR 8641",
        "frCitation": "90 FR 8641",
        "frDocumentNumber": "2025-02116",
        "publishedAt": "2025-01-31",
        "issues": [
          {
            "issueKey": "gov_transparency",
            "direction": "advances",
            "isPrimary": true,
            "weight": 95,
            "plain": "Ordered plans for the full release of federal records on the assassinations of President Kennedy, Senator Robert Kennedy, and the Reverend Martin Luther King.",
            "rationale": "Section 1 says the families and the American people deserve transparency and that continued redaction of Kennedy assassination records is not in the public interest. Section 2 directs plans for full and complete release of those records."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-31",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14176 document record, 90 FR 8641",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/31/2025-02116/declassification-of-records-concerning-the-assassinations-of-president-john-f-kennedy-senator-robert",
            "note": "Signed 2025-01-23 and published 2025-01-31 at 90 FR 8641. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14177",
        "executiveOrderNumber": 14177,
        "title": "President's Council of Advisors on Science and Technology",
        "actedAt": "2025-01-23",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/31/2025-02121/presidents-council-of-advisors-on-science-and-technology",
        "sourceLabel": "Federal Register — Executive Order 14177, 90 FR 8643",
        "frCitation": "90 FR 8643",
        "frDocumentNumber": "2025-02121",
        "publishedAt": "2025-01-31",
        "issues": [
          {
            "issueKey": "tech_innovation",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Reestablished the President's Council of Advisors on Science and Technology to advise on science, technology, education, and innovation, including artificial intelligence and quantum computing.",
            "rationale": "Section 1 frames technological dominance in artificial intelligence, quantum computing, and biotechnology as a national priority. Section 2 establishes PCAST, and section 3 assigns it to advise on science, technology, education, and innovation policy."
          },
          {
            "issueKey": "ai_regulation",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 45,
            "plain": "Criticized ideological constraints on science and technology and charged the council with charting American leadership in emerging technologies.",
            "rationale": "Section 1 says ideological dogmas have stifled innovation, and the council is established to guide leadership in transformative technologies including artificial intelligence."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-31",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14177 document record, 90 FR 8643",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/31/2025-02121/presidents-council-of-advisors-on-science-and-technology",
            "note": "Signed 2025-01-23 and published 2025-01-31 at 90 FR 8643. The register's disposition record for this document reads: 'See: EO 12968, August 2, 1995; EO 14009, September 29, 2023 Revokes: EO 14007, January 27, 2021 Continued by: EO 14354, September 29, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14179",
        "executiveOrderNumber": 14179,
        "title": "Removing Barriers to American Leadership in Artificial Intelligence",
        "actedAt": "2025-01-23",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/31/2025-02172/removing-barriers-to-american-leadership-in-artificial-intelligence",
        "sourceLabel": "Federal Register — Executive Order 14179, 90 FR 8741",
        "frCitation": "90 FR 8741",
        "frDocumentNumber": "2025-02172",
        "publishedAt": "2025-01-31",
        "issues": [
          {
            "issueKey": "ai_regulation",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 90,
            "plain": "Revoked barriers tied to the prior artificial intelligence order and directed agencies to suspend or rescind actions that obstruct American AI leadership.",
            "rationale": "Section 1 revokes certain existing AI policies that act as barriers to innovation. Section 5 directs review of actions taken under Executive Order 14110 and suspension, revision, or rescission of those that obstruct the policy of AI dominance."
          },
          {
            "issueKey": "tech_innovation",
            "direction": "advances",
            "isPrimary": false,
            "weight": 80,
            "plain": "Set a policy of sustaining American leadership in artificial intelligence and ordered an action plan to achieve it.",
            "rationale": "Section 2 makes it policy to sustain and enhance America's global AI dominance. Section 4 directs development of an Artificial Intelligence Action Plan."
          },
          {
            "issueKey": "china_policy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Framed AI leadership as competition with global competitors racing to exploit transformative technologies.",
            "rationale": "Section 1 of the related science council order is separate; this order's section 2 ties AI dominance to economic competitiveness and national security against competing powers. The text itself says global competitors in the purpose of leadership."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-31",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14179 document record, 90 FR 8741",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/31/2025-02172/removing-barriers-to-american-leadership-in-artificial-intelligence",
            "note": "Signed 2025-01-23 and published 2025-01-31 at 90 FR 8741. The register's disposition record for this document reads: 'See: EO 14365, December 11, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14180",
        "executiveOrderNumber": 14180,
        "title": "Council To Assess the Federal Emergency Management Agency",
        "actedAt": "2025-01-24",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/31/2025-02173/council-to-assess-the-federal-emergency-management-agency",
        "sourceLabel": "Federal Register — Executive Order 14180, 90 FR 8743",
        "frCitation": "90 FR 8743",
        "frDocumentNumber": "2025-02173",
        "publishedAt": "2025-01-31",
        "issues": [
          {
            "issueKey": "disaster_resilience",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Established a council to review FEMA's disaster response and recommend improvements or structural changes for national resilience.",
            "rationale": "Section 1 says federal responses to Hurricane Helene and other disasters show the need to improve FEMA, and that the agency requires a full-scale review. Section 2 establishes the FEMA Review Council."
          },
          {
            "issueKey": "states_federal_power",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Directed the review council to include expertise on federal-state relationships in disaster response.",
            "rationale": "Section 2(b) says non-federal members shall have expertise in disaster relief, emergency preparedness, natural disasters, federal-state relationships, and budget management."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-31",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14180 document record, 90 FR 8743",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/31/2025-02173/council-to-assess-the-federal-emergency-management-agency",
            "note": "Signed 2025-01-24 and published 2025-01-31 at 90 FR 8743. The register's disposition record for this document reads: 'See: EO 14239, March 18, 2025; EO 14397, March 24, 2026'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14181",
        "executiveOrderNumber": 14181,
        "title": "Emergency Measures To Provide Water Resources in California and Improve Disaster Response in Certain Areas",
        "actedAt": "2025-01-24",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/01/31/2025-02174/emergency-measures-to-provide-water-resources-in-california-and-improve-disaster-response-in-certain",
        "sourceLabel": "Federal Register — Executive Order 14181, 90 FR 8747",
        "frCitation": "90 FR 8747",
        "frDocumentNumber": "2025-02174",
        "publishedAt": "2025-01-31",
        "issues": [
          {
            "issueKey": "water_storage",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed federal agencies to maximize water deliveries and storage in California, including Central Valley Project operations, to support wildfire response.",
            "rationale": "Section 2 directs actions to override activities that burden water deliveries and directs the Bureau of Reclamation to operate the Central Valley Project to deliver more water, including by increasing storage and conveyance."
          },
          {
            "issueKey": "water",
            "direction": "advances",
            "isPrimary": false,
            "weight": 80,
            "plain": "Ordered emergency measures to provide Southern California with water resources for fighting and preventing wildfires.",
            "rationale": "Section 1 makes it policy to provide Southern California with necessary water resources. Section 2 directs agencies to ensure adequate water resources in Southern California."
          },
          {
            "issueKey": "disaster_resilience",
            "direction": "advances",
            "isPrimary": false,
            "weight": 85,
            "plain": "Directed housing relief, debris removal, road repair, and preparedness grants for communities hit by the Los Angeles wildfires and Hurricane Helene.",
            "rationale": "Section 4 directs housing relief for wildfire survivors, expedited debris removal, and use of preparedness grants. Section 5 directs roadway clearance and housing relief for North Carolina families affected by Hurricane Helene."
          },
          {
            "issueKey": "permitting_reform",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Directed identification of regulatory hurdles on California water projects and plans to suspend, revise, or rescind rules that unduly burden those projects.",
            "rationale": "Section 2(g) directs officials to identify regulatory hurdles that unduly burden water-supply and storage projects and develop a plan to suspend, revise, or rescind regulations that unduly burden them."
          },
          {
            "issueKey": "housing_support",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Directed federal housing strategies to expedite housing relief for families displaced by the Los Angeles wildfires and Hurricane Helene.",
            "rationale": "Section 4(a) and section 5(b) direct HUD and FEMA to provide integrated federal housing strategies that expedite housing relief for displaced survivors."
          },
          {
            "issueKey": "infrastructure",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Directed expedited clearance and rebuilding of roads and bridges, including Interstate 40 in North Carolina, after Hurricane Helene.",
            "rationale": "Section 5(a) directs transportation, FEMA, and the Small Business Administration to expedite roadway clearance or rebuilding, including Interstate 40, and repair of roads and bridges."
          },
          {
            "issueKey": "states_federal_power",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 50,
            "plain": "Directed federal water operations to proceed notwithstanding contrary California state or local laws.",
            "rationale": "Section 2(c) directs operation of the Central Valley Project to deliver more water notwithstanding any contrary State or local laws."
          },
          {
            "issueKey": "energy_production",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Directed the Bureau of Reclamation to use the Central Valley Project to produce additional hydropower along with more water deliveries.",
            "rationale": "Section 2(c) directs the Bureau of Reclamation to operate the Central Valley Project to deliver more water and produce additional hydropower."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-01-31",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14181 document record, 90 FR 8747",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/01/31/2025-02174/emergency-measures-to-provide-water-resources-in-california-and-improve-disaster-response-in-certain",
            "note": "Signed 2025-01-24 and published 2025-01-31 at 90 FR 8747. The register's disposition record for this document reads: 'See: EO 14377, January 23, 2026; EO 14378, January 23, 2026'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14183",
        "executiveOrderNumber": 14183,
        "title": "Prioritizing Military Excellence and Readiness",
        "actedAt": "2025-01-27",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/03/2025-02178/prioritizing-military-excellence-and-readiness",
        "sourceLabel": "Federal Register — Executive Order 14183, 90 FR 8757",
        "frCitation": "90 FR 8757",
        "frDocumentNumber": "2025-02178",
        "publishedAt": "2025-02-03",
        "issues": [
          {
            "issueKey": "lgbtq_rights",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed updated military medical standards so that service is limited for people with gender dysphoria, and ended pronoun practices that do not reflect sex.",
            "rationale": "Section 2 says the readiness policy conflicts with medical constraints on individuals with gender dysphoria and with pronoun usage that does not reflect sex. Section 4 directs updates to Defense Department medical standards and an end to identification-based pronoun usage."
          },
          {
            "issueKey": "strong_defense",
            "direction": "advances",
            "isPrimary": false,
            "weight": 80,
            "plain": "Set military readiness, lethality, and cohesion standards and directed the services to implement them.",
            "rationale": "Section 1 says military excellence cannot be diluted, and section 2 sets policy for troop readiness, lethality, cohesion, and integrity."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-03",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14183 document record, 90 FR 8757",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/03/2025-02178/prioritizing-military-excellence-and-readiness",
            "note": "Signed 2025-01-27 and published 2025-02-03 at 90 FR 8757. The register's disposition record for this document reads: 'See: EO 14148, January 20, 2025; EO 14168, January 20, 2025 Revokes: EO 14004, January 25, 2021'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14185",
        "executiveOrderNumber": 14185,
        "title": "Restoring America's Fighting Force",
        "actedAt": "2025-01-27",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/03/2025-02181/restoring-americas-fighting-force",
        "sourceLabel": "Federal Register — Executive Order 14185, 90 FR 8763",
        "frCitation": "90 FR 8763",
        "frDocumentNumber": "2025-02181",
        "publishedAt": "2025-02-03",
        "issues": [
          {
            "issueKey": "end_dei",
            "direction": "advances",
            "isPrimary": true,
            "weight": 95,
            "plain": "Abolished diversity, equity, and inclusion offices in the Defense Department and the Coast Guard and barred race or sex preferences in the armed forces.",
            "rationale": "Section 2 sets a policy that the armed forces operate free from preference based on race or sex. Section 4 directs abolition of every DEI office within the Department of Defense and the Coast Guard."
          },
          {
            "issueKey": "strong_defense",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Tied the removal of DEI programs to restoring merit, unit cohesion, and force readiness.",
            "rationale": "Section 1 says DEI programs undermine leadership, merit, and unit cohesion, thereby eroding lethality and force readiness."
          },
          {
            "issueKey": "lgbtq_rights",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 60,
            "plain": "Barred military institutions from promoting gender ideology and directed review of academy leadership and curriculum.",
            "rationale": "Section 4 includes programs that promote gender ideology among vestiges to abolish, and section 6 prohibits promoting gender ideology in defense institutions."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-03",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14185 document record, 90 FR 8763",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/03/2025-02181/restoring-americas-fighting-force",
            "note": "Signed 2025-01-27 and published 2025-02-03 at 90 FR 8763. The register's disposition record for this document reads: 'See: EO 13950, September 22, 2020; EO 14168, January 20, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14188",
        "executiveOrderNumber": 14188,
        "title": "Additional Measures To Combat Anti-Semitism",
        "actedAt": "2025-01-29",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/03/2025-02230/additional-measures-to-combat-anti-semitism",
        "sourceLabel": "Federal Register — Executive Order 14188, 90 FR 8847",
        "frCitation": "90 FR 8847",
        "frDocumentNumber": "2025-02230",
        "publishedAt": "2025-02-03",
        "issues": [
          {
            "issueKey": "israel_support",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Reaffirmed the earlier antisemitism order and directed agencies to identify tools to combat antisemitism after the October 7 attacks on Israel.",
            "rationale": "Section 1 reaffirms Executive Order 13899 and directs additional measures after the Hamas attacks of October 7, 2023, against Israel. Section 3 directs agency reports on authorities to curb antisemitism."
          },
          {
            "issueKey": "school_safety",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Directed inventories of civil-rights complaints about campus antisemitism, including harassment and threats against Jewish students.",
            "rationale": "Section 1 describes denial of access, intimidation, harassment, and assault faced by Jewish students. Section 3 directs reports on complaints against institutions of higher education and Title VI complaints, including in K-12 education."
          },
          {
            "issueKey": "deportations",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Directed recommendations so institutions can report alien students and staff whose conduct may support removal under inadmissibility grounds.",
            "rationale": "Section 3(e) directs recommendations for monitoring and reporting activities by alien students and staff relevant to inadmissibility grounds, and for ensuring such reports lead, as appropriate, to investigations and removal."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-03",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14188 document record, 90 FR 8847",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/03/2025-02230/additional-measures-to-combat-anti-semitism",
            "note": "Signed 2025-01-29 and published 2025-02-03 at 90 FR 8847. The register's disposition record for this document reads: 'See: EO 13899, December 11, 2019'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14189",
        "executiveOrderNumber": 14189,
        "title": "Celebrating America's 250th Birthday",
        "actedAt": "2025-01-29",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/03/2025-02231/celebrating-americas-250th-birthday",
        "sourceLabel": "Federal Register — Executive Order 14189, 90 FR 8849",
        "frCitation": "90 FR 8849",
        "frDocumentNumber": "2025-02231",
        "publishedAt": "2025-02-03",
        "issues": [
          {
            "issueKey": "civics_education",
            "direction": "advances",
            "isPrimary": true,
            "weight": 75,
            "plain": "Established a White House task force to plan the 250th anniversary celebration and reinstated orders on monuments and the National Garden of American Heroes.",
            "rationale": "Section 2 establishes Task Force 250 to plan the celebration of the 250th anniversary of American Independence. Section 3 reinstates orders on monuments and the National Garden of American Heroes."
          },
          {
            "issueKey": "tough_on_crime",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Reinstated the prior order protecting American monuments, memorials, and statues from vandalism and related violence.",
            "rationale": "Section 4 reinstates Executive Order 13933, Protecting American Monuments, Memorials, and Statues and Combatting Recent Criminal Violence, citing vandalism and assaults on federal officers."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-03",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14189 document record, 90 FR 8849",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/03/2025-02231/celebrating-americas-250th-birthday",
            "note": "Signed 2025-01-29 and published 2025-02-03 at 90 FR 8849. The register's disposition record for this document reads: 'See: EO 14029, May 14, 2021; EO 14252, March 27, 2025 Reinstates: EO 13933, June 26, 2020; EO 13934, July 3, 2020; EO 13978, January 18, 2021'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14196",
        "executiveOrderNumber": 14196,
        "title": "A Plan for Establishing a United States Sovereign Wealth Fund",
        "actedAt": "2025-02-03",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/10/2025-02477/a-plan-for-establishing-a-united-states-sovereign-wealth-fund",
        "sourceLabel": "Federal Register — Executive Order 14196, 90 FR 9181",
        "frCitation": "90 FR 9181",
        "frDocumentNumber": "2025-02477",
        "publishedAt": "2025-02-10",
        "issues": [
          {
            "issueKey": "national_debt",
            "direction": "advances",
            "isPrimary": true,
            "weight": 70,
            "plain": "Directed a plan for a United States sovereign wealth fund to promote fiscal sustainability and economic security for future generations.",
            "rationale": "Section 1 says a sovereign wealth fund would promote fiscal sustainability, lessen the burden of taxes, and establish economic security for future generations. Section 2 directs Treasury and Commerce to develop the plan."
          },
          {
            "issueKey": "lower_taxes",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Described a sovereign wealth fund as a way to lessen the burden of taxes on American families and small businesses.",
            "rationale": "Section 1 says it is in the interest of the American people to establish a sovereign wealth fund to lessen the burden of taxes on American families and small businesses."
          },
          {
            "issueKey": "econ_growth",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Directed planning for a fund intended to steward national wealth and promote United States economic leadership.",
            "rationale": "Section 1 ties the fund to stewardship of national wealth and promotion of United States economic and strategic leadership internationally."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-10",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14196 document record, 90 FR 9181",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/10/2025-02477/a-plan-for-establishing-a-united-states-sovereign-wealth-fund",
            "note": "Signed 2025-02-03 and published 2025-02-10 at 90 FR 9181. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14197",
        "executiveOrderNumber": 14197,
        "title": "Progress on the Situation at Our Northern Border",
        "actedAt": "2025-02-03",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/10/2025-02478/progress-on-the-situation-at-our-northern-border",
        "sourceLabel": "Federal Register — Executive Order 14197, 90 FR 9183",
        "frCitation": "90 FR 9183",
        "frDocumentNumber": "2025-02478",
        "publishedAt": "2025-02-10",
        "issues": [
          {
            "issueKey": "tariffs_authority",
            "direction": "advances",
            "isPrimary": true,
            "weight": 70,
            "plain": "Paused additional duties on Canadian products until March 4, 2025, while assessing Canada's steps on migration and illicit drugs.",
            "rationale": "Section 3 pauses the additional 25 percent duties, and 10 percent duties on energy products, so they would not take effect until March 4, 2025, and amends the February 1 order to that date."
          },
          {
            "issueKey": "border_security",
            "direction": "advances",
            "isPrimary": false,
            "weight": 65,
            "plain": "Kept the northern border tariff threat in place while officials assessed illegal migration and continued review of the border situation.",
            "rationale": "Section 2 says Canada took immediate steps on illegal migration and illicit drugs, and section 3 says tariffs could be implemented immediately if those crises worsen."
          },
          {
            "issueKey": "immig_fentanyl",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Tied the paused northern border duties to the illicit drug crisis and Canada's interception of drug trafficking.",
            "rationale": "Section 1 describes the threat as failure to intercept drug trafficking organizations and illicit drugs, and section 3 keeps assessment of the illicit drug crisis during the pause."
          },
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Delayed the effective date of additional duties on products of Canada, including energy products.",
            "rationale": "Section 3 pauses the additional ad valorem duties on articles that are products of Canada until March 4, 2025."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-10",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14197 document record, 90 FR 9183",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/10/2025-02478/progress-on-the-situation-at-our-northern-border",
            "note": "Signed 2025-02-03 and published 2025-02-10 at 90 FR 9183. The register's disposition record for this document reads: 'See: EO 14193, February 1, 2025; EO 14227, March 2, 2025; EO 14257, April 2, 2025; EO 14289, April 29, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14198",
        "executiveOrderNumber": 14198,
        "title": "Progress on the Situation at Our Southern Border",
        "actedAt": "2025-02-03",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/10/2025-02479/progress-on-the-situation-at-our-southern-border",
        "sourceLabel": "Federal Register — Executive Order 14198, 90 FR 9185",
        "frCitation": "90 FR 9185",
        "frDocumentNumber": "2025-02479",
        "publishedAt": "2025-02-10",
        "issues": [
          {
            "issueKey": "tariffs_authority",
            "direction": "advances",
            "isPrimary": true,
            "weight": 70,
            "plain": "Paused the additional 25 percent duty on Mexican products until March 4, 2025, while assessing Mexico's steps on migration and illicit drugs.",
            "rationale": "Section 3 pauses the additional 25 percent ad valorem duty so it would not take effect until March 4, 2025, and amends the February 1 southern border order."
          },
          {
            "issueKey": "border_security",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Kept the southern border tariff threat in place while officials assessed illegal migration from Mexico.",
            "rationale": "Section 2 notes Mexico's steps on illegal migration and illicit drugs, and section 3 says the tariffs could be implemented immediately if those crises worsen."
          },
          {
            "issueKey": "immig_fentanyl",
            "direction": "advances",
            "isPrimary": false,
            "weight": 65,
            "plain": "Tied the paused southern border duties to Mexican drug trafficking organizations and the illicit drug crisis.",
            "rationale": "Section 1 describes the threat as failure to intercept Mexican drug trafficking organizations and illicit drugs."
          },
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Delayed the effective date of the additional duty on articles that are products of Mexico.",
            "rationale": "Section 3 pauses the additional 25 percent duty on products of Mexico until March 4, 2025."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-10",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14198 document record, 90 FR 9185",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/10/2025-02479/progress-on-the-situation-at-our-southern-border",
            "note": "Signed 2025-02-03 and published 2025-02-10 at 90 FR 9185. The register's disposition record for this document reads: 'See: EO 14194, February 1, 2025; EO 14227, March 2, 2025; EO 14257, April 2, 2025; EO 14289, April 29, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14199",
        "executiveOrderNumber": 14199,
        "title": "Withdrawing the United States From and Ending Funding to Certain United Nations Organizations and Reviewing United States Support to All International Organizations",
        "actedAt": "2025-02-04",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/10/2025-02504/withdrawing-the-united-states-from-and-ending-funding-to-certain-united-nations-organizations-and",
        "sourceLabel": "Federal Register — Executive Order 14199, 90 FR 9275",
        "frCitation": "90 FR 9275",
        "frDocumentNumber": "2025-02504",
        "publishedAt": "2025-02-10",
        "issues": [
          {
            "issueKey": "america_first_fp",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Ended United States participation in the UN Human Rights Council, stopped funding for UNRWA, reviewed UNESCO membership, and ordered a review of other international organizations.",
            "rationale": "Section 2 says the United States will not participate in the UNHRC and will review UNESCO membership. Section 3 bars funds for UNRWA and directs a review of international organizations, conventions, and treaties."
          },
          {
            "issueKey": "israel_support",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Cited anti-Israel and antisemitic conduct by UN bodies, including reported UNRWA ties to the October 7 attack, as grounds for withdrawal and funding cuts.",
            "rationale": "Section 1 says UNRWA employees were involved in the October 7, 2023 Hamas attack on Israel and that UNESCO demonstrated anti-Israel sentiment."
          },
          {
            "issueKey": "usaid_foreign_aid",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Directed withholding of contributions to named UN bodies and a review of funding to international organizations.",
            "rationale": "Section 3 directs agencies not to fund UNRWA and to withhold the United States share of UN regular budget funding for the UNHRC, and orders review of support to international organizations."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-10",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14199 document record, 90 FR 9275",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/10/2025-02504/withdrawing-the-united-states-from-and-ending-funding-to-certain-united-nations-organizations-and",
            "note": "Signed 2025-02-04 and published 2025-02-10 at 90 FR 9275. The register's disposition record for this document reads: 'See: Memo. of January 7, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14200",
        "executiveOrderNumber": 14200,
        "title": "Amendment to Duties Addressing the Synthetic Opioid Supply Chain in the People's Republic of China",
        "actedAt": "2025-02-05",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/11/2025-02512/amendment-to-duties-addressing-the-synthetic-opioid-supply-chain-in-the-peoples-republic-of-china",
        "sourceLabel": "Federal Register — Executive Order 14200, 90 FR 9277",
        "frCitation": "90 FR 9277",
        "frDocumentNumber": "2025-02512",
        "publishedAt": "2025-02-11",
        "issues": [
          {
            "issueKey": "tariffs_china",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Amended the China synthetic-opioid duty order so duty-free de minimis treatment would end once systems could collect the tariff revenue.",
            "rationale": "Section 1 replaces subsection (g) so duty-free de minimis treatment remains available until the Secretary of Commerce notifies the President that adequate systems are in place to collect the tariff revenue."
          },
          {
            "issueKey": "immig_fentanyl",
            "direction": "advances",
            "isPrimary": false,
            "weight": 75,
            "plain": "Adjusted duty rules aimed at the synthetic opioid supply chain in China, including treatment of low-value shipments.",
            "rationale": "The order amends duties addressing the synthetic opioid supply chain in the People's Republic of China and sets when de minimis treatment ceases for covered articles."
          },
          {
            "issueKey": "china_policy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Amended the tariff order addressing the synthetic opioid supply chain in the People's Republic of China.",
            "rationale": "Section 1 amends the February 1, 2025 order imposing duties to address the synthetic opioid supply chain in the People's Republic of China."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-11",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14200 document record, 90 FR 9277",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/11/2025-02512/amendment-to-duties-addressing-the-synthetic-opioid-supply-chain-in-the-peoples-republic-of-china",
            "note": "Signed 2025-02-05 and published 2025-02-11 at 90 FR 9277. The register's disposition record for this document reads: 'See: EO 14195, February 1, 2025; EO 14228, March 3, 2025; EO 14256, April 2, 2025; EO 14324, July 30, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14202",
        "executiveOrderNumber": 14202,
        "title": "Eradicating Anti-Christian Bias",
        "actedAt": "2025-02-06",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/12/2025-02611/eradicating-anti-christian-bias",
        "sourceLabel": "Federal Register — Executive Order 14202, 90 FR 9365",
        "frCitation": "90 FR 9365",
        "frDocumentNumber": "2025-02611",
        "publishedAt": "2025-02-12",
        "issues": [
          {
            "issueKey": "religious_liberty",
            "direction": "advances",
            "isPrimary": true,
            "weight": 95,
            "plain": "Established a Justice Department task force to identify and end unlawful anti-Christian policies and protect religious liberty.",
            "rationale": "Section 1 makes it policy to protect religious freedoms and end anti-Christian weaponization of government. Section 2 establishes the Task Force to Eradicate Anti-Christian Bias."
          },
          {
            "issueKey": "pro_life",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Cited prosecutions of pro-life Christians demonstrating outside abortion facilities as part of the basis for the religious-liberty task force.",
            "rationale": "Section 1 describes federal charges against peaceful pro-life Christians for praying and demonstrating outside abortion facilities, and notes pardons issued on January 23, 2025."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-12",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14202 document record, 90 FR 9365",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/12/2025-02611/eradicating-anti-christian-bias",
            "note": "Signed 2025-02-06 and published 2025-02-12 at 90 FR 9365. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14203",
        "executiveOrderNumber": 14203,
        "title": "Imposing Sanctions on the International Criminal Court",
        "actedAt": "2025-02-06",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/12/2025-02612/imposing-sanctions-on-the-international-criminal-court",
        "sourceLabel": "Federal Register — Executive Order 14203, 90 FR 9369",
        "frCitation": "90 FR 9369",
        "frDocumentNumber": "2025-02612",
        "publishedAt": "2025-02-12",
        "issues": [
          {
            "issueKey": "israel_support",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Declared a national emergency and imposed sanctions on the International Criminal Court over actions targeting the United States and Israel, including warrants against Israeli officials.",
            "rationale": "The preamble says the ICC issued arrest warrants targeting Israeli Prime Minister Benjamin Netanyahu and former Defense Minister Yoav Gallant. Section 1 blocks property of listed persons and others engaged in ICC efforts against protected persons."
          },
          {
            "issueKey": "america_first_fp",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Blocked property and suspended entry of ICC officials and others supporting ICC cases against protected United States persons and allies.",
            "rationale": "Section 1 blocks property of persons engaged in ICC efforts to investigate or prosecute protected persons without consent. Section 4 suspends entry of covered aliens and immediate family members."
          },
          {
            "issueKey": "strong_defense",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Acted to protect United States service members and officials from ICC investigation or prosecution.",
            "rationale": "The preamble says ICC actions endanger current and former United States personnel, including active service members, and cites the American Servicemembers' Protection Act."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-12",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14203 document record, 90 FR 9369",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/12/2025-02612/imposing-sanctions-on-the-international-criminal-court",
            "note": "Signed 2025-02-06 and published 2025-02-12 at 90 FR 9369. The register's disposition record for this document reads: 'See: Proc. 8693, July 24, 2011; Notice of January 20, 2026 (91 FR 3311)'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14204",
        "executiveOrderNumber": 14204,
        "title": "Addressing Egregious Actions of the Republic of South Africa",
        "actedAt": "2025-02-07",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/12/2025-02630/addressing-egregious-actions-of-the-republic-of-south-africa",
        "sourceLabel": "Federal Register — Executive Order 14204, 90 FR 9497",
        "frCitation": "90 FR 9497",
        "frDocumentNumber": "2025-02630",
        "publishedAt": "2025-02-12",
        "issues": [
          {
            "issueKey": "usaid_foreign_aid",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Directed agencies, including USAID, to halt foreign aid or assistance to South Africa to the maximum extent allowed by law.",
            "rationale": "Section 2 says the United States shall not provide aid or assistance to South Africa. Section 3 directs agencies, including USAID, to halt foreign aid or assistance delivered to South Africa."
          },
          {
            "issueKey": "america_first_fp",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Cut aid to South Africa and directed prioritized refugee resettlement for Afrikaners described as victims of racial discrimination.",
            "rationale": "Section 2 sets the policy of ending aid and promoting resettlement of Afrikaner refugees. Section 4 directs steps to prioritize admission and resettlement through the refugee admissions program."
          },
          {
            "issueKey": "immig_legal",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Directed prioritization of refugee admission and resettlement for Afrikaners in South Africa.",
            "rationale": "Section 4 directs the Secretary of State and the Secretary of Homeland Security to prioritize humanitarian relief, including admission and resettlement through the United States Refugee Admissions Program, for Afrikaners in South Africa."
          },
          {
            "issueKey": "israel_support",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Cited South Africa's genocide case against Israel at the International Court of Justice among the actions the order opposed.",
            "rationale": "Section 1 says South Africa accused Israel, not Hamas, of genocide in the International Court of Justice."
          },
          {
            "issueKey": "iran_policy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Cited South Africa's renewed relations with Iran, including commercial, military, and nuclear arrangements, among the actions the order opposed.",
            "rationale": "Section 1 says South Africa has been reinvigorating its relations with Iran to develop commercial, military, and nuclear arrangements."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-12",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14204 document record, 90 FR 9497",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/12/2025-02630/addressing-egregious-actions-of-the-republic-of-south-africa",
            "note": "Signed 2025-02-07 and published 2025-02-12 at 90 FR 9497. The register's disposition record for this document reads: 'See: Presidential Determination 2025-13, September 30, 2025; Presidential Determination 2026-14, May 21, 2026; Presidential Determination 2026-24, September 25, 2026'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14205",
        "executiveOrderNumber": 14205,
        "title": "Establishment of the White House Faith Office",
        "actedAt": "2025-02-07",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/12/2025-02635/establishment-of-the-white-house-faith-office",
        "sourceLabel": "Federal Register — Executive Order 14205, 90 FR 9499",
        "frCitation": "90 FR 9499",
        "frDocumentNumber": "2025-02635",
        "publishedAt": "2025-02-12",
        "issues": [
          {
            "issueKey": "religious_liberty",
            "direction": "advances",
            "isPrimary": true,
            "weight": 95,
            "plain": "Established the White House Faith Office to help faith-based organizations serve communities and to identify burdens on the free exercise of religion.",
            "rationale": "Section 1 says the executive branch will honor religious liberty and end religious discrimination by the federal government. Section 3 establishes the White House Faith Office, and section 4 directs it to identify burdens on free exercise."
          },
          {
            "issueKey": "family_support",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Directed the Faith Office to support faith-based work that strengthens families, foster care, and adoption.",
            "rationale": "The order's opening purpose includes strengthening American families, and section 4 lists strengthening marriage and family and promoting foster care and adoption among areas for consultation."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-12",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14205 document record, 90 FR 9499",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/12/2025-02635/establishment-of-the-white-house-faith-office",
            "note": "Signed 2025-02-07 and published 2025-02-12 at 90 FR 9499. The register's disposition record for this document reads: 'See: EO 13198, January 29, 2001; EO 13280, December 12, 2002; EO 13342, June 1, 2004; EO 13397, March 7, 2006; EO 13559, November 17, 2010 Amends: EO 13279, December 12, 2002; EO 13280, December 12, 2002; EO 13342, June 1, 2004; EO 13397, March 7, 2006'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14207",
        "executiveOrderNumber": 14207,
        "title": "Eliminating the Federal Executive Institute",
        "actedAt": "2025-02-10",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/14/2025-02734/eliminating-the-federal-executive-institute",
        "sourceLabel": "Federal Register — Executive Order 14207, 90 FR 9583",
        "frCitation": "90 FR 9583",
        "frDocumentNumber": "2025-02734",
        "publishedAt": "2025-02-14",
        "issues": [
          {
            "issueKey": "gov_waste",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Directed the Office of Personnel Management to eliminate the Federal Executive Institute and revoked documents that required it.",
            "rationale": "Section 1 says the Federal Executive Institute should be eliminated to refocus government on serving taxpayers. Section 2 directs OPM to eliminate it and revokes the memorandum and order provisions that required it."
          },
          {
            "issueKey": "cut_spending",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Eliminated a federal leadership-training program as part of treating taxpayer dollars responsibly.",
            "rationale": "Section 1 says it is policy to treat taxpayer dollars responsibly and eliminate programs that do not directly benefit the American people, and section 2 eliminates the institute."
          },
          {
            "issueKey": "federal_workforce_cuts",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Ended a government program designed to provide leadership training to federal executives.",
            "rationale": "Section 2 directs elimination of the Federal Executive Institute, a program designed to provide leadership training to federal executives."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-14",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14207 document record, 90 FR 9583",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/14/2025-02734/eliminating-the-federal-executive-institute",
            "note": "Signed 2025-02-10 and published 2025-02-14 at 90 FR 9583. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14208",
        "executiveOrderNumber": 14208,
        "title": "Ending Procurement and Forced Use of Paper Straws",
        "actedAt": "2025-02-10",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/14/2025-02735/ending-procurement-and-forced-use-of-paper-straws",
        "sourceLabel": "Federal Register — Executive Order 14208, 90 FR 9585",
        "frCitation": "90 FR 9585",
        "frDocumentNumber": "2025-02735",
        "publishedAt": "2025-02-14",
        "issues": [
          {
            "issueKey": "climate_action",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 70,
            "plain": "Directed agencies to stop procuring paper straws and to end policies that disfavor plastic straws.",
            "rationale": "Section 1 makes it policy to end the use of paper straws. Section 2 directs agencies to eliminate procurement of paper straws and policies designed to disfavor plastic straws."
          },
          {
            "issueKey": "gov_regulation",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Ordered elimination of executive-branch policies designed to disfavor plastic straws and a national strategy to end paper straw use.",
            "rationale": "Section 2(c) directs a National Strategy to End the Use of Paper Straws covering elimination of policies that disfavor plastic straws and contract terms with jurisdictions that ban them."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-14",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14208 document record, 90 FR 9585",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/14/2025-02735/ending-procurement-and-forced-use-of-paper-straws",
            "note": "Signed 2025-02-10 and published 2025-02-14 at 90 FR 9585. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14209",
        "executiveOrderNumber": 14209,
        "title": "Pausing Foreign Corrupt Practices Act Enforcement To Further American Economic and National Security",
        "actedAt": "2025-02-10",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/14/2025-02736/pausing-foreign-corrupt-practices-act-enforcement-to-further-american-economic-and-national-security",
        "sourceLabel": "Federal Register — Executive Order 14209, 90 FR 9587",
        "frCitation": "90 FR 9587",
        "frDocumentNumber": "2025-02736",
        "publishedAt": "2025-02-14",
        "issues": [
          {
            "issueKey": "econ_growth",
            "direction": "advances",
            "isPrimary": true,
            "weight": 75,
            "plain": "Paused new Foreign Corrupt Practices Act investigations and directed revised enforcement guidelines to reduce barriers to American commerce abroad.",
            "rationale": "Section 2 directs the Attorney General to cease initiation of new FCPA investigations or enforcement actions during a review period and to issue updated guidelines."
          },
          {
            "issueKey": "america_first_fp",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Tied the pause in foreign-bribery enforcement to presidential foreign policy authority and American economic competitiveness.",
            "rationale": "Section 1 says overexpansive FCPA enforcement harms American economic competitiveness and national security, and directs enforcement discretion to preserve foreign affairs authority."
          },
          {
            "issueKey": "econ_corp_account",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 50,
            "plain": "Paused new investigations under the Foreign Corrupt Practices Act and ordered review of existing cases.",
            "rationale": "Section 2(a) directs the Attorney General to cease initiation of new FCPA investigations or enforcement actions, unless an exception is made, and to review existing matters."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-14",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14209 document record, 90 FR 9587",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/14/2025-02736/pausing-foreign-corrupt-practices-act-enforcement-to-further-american-economic-and-national-security",
            "note": "Signed 2025-02-10 and published 2025-02-14 at 90 FR 9587. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14211",
        "executiveOrderNumber": 14211,
        "title": "One Voice for America's Foreign Relations",
        "actedAt": "2025-02-12",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/18/2025-02841/one-voice-for-americas-foreign-relations",
        "sourceLabel": "Federal Register — Executive Order 14211, 90 FR 9831",
        "frCitation": "90 FR 9831",
        "frDocumentNumber": "2025-02841",
        "publishedAt": "2025-02-18",
        "issues": [
          {
            "issueKey": "civil_service_control",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Directed Foreign Service personnel reforms so employees who do not faithfully implement the President's foreign policy can face discipline, including separation.",
            "rationale": "Section 2 says failure to faithfully implement the President's policy is grounds for professional discipline, including separation. Section 5 directs reforms in recruiting, evaluation, and retention."
          },
          {
            "issueKey": "america_first_fp",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Directed the Secretary of State to reform administration of foreign relations so the President's foreign policy is implemented faithfully.",
            "rationale": "Section 5 directs the Secretary to reform the Foreign Service and the administration of foreign relations to ensure faithful implementation of the President's foreign policy agenda."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-18",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14211 document record, 90 FR 9831",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/18/2025-02841/one-voice-for-americas-foreign-relations",
            "note": "Signed 2025-02-12 and published 2025-02-18 at 90 FR 9831. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14213",
        "executiveOrderNumber": 14213,
        "title": "Establishing the National Energy Dominance Council",
        "actedAt": "2025-02-14",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/20/2025-02928/establishing-the-national-energy-dominance-council",
        "sourceLabel": "Federal Register — Executive Order 14213, 90 FR 9945",
        "frCitation": "90 FR 9945",
        "frDocumentNumber": "2025-02928",
        "publishedAt": "2025-02-20",
        "issues": [
          {
            "issueKey": "energy_production",
            "direction": "advances",
            "isPrimary": true,
            "weight": 95,
            "plain": "Established the National Energy Dominance Council to advise on producing more domestic energy, including oil, gas, coal, nuclear, and critical minerals.",
            "rationale": "Section 1 makes it policy to make America energy dominant. Section 2 establishes the council, and section 4 directs advice on increasing energy production, pipelines, and power plants."
          },
          {
            "issueKey": "nuclear_power",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Directed the council to advise on bringing small modular nuclear reactors online.",
            "rationale": "Section 4(d)(ii) includes bringing Small Modular Nuclear Reactors online among actions agencies can take to increase energy production."
          },
          {
            "issueKey": "permitting_reform",
            "direction": "advances",
            "isPrimary": false,
            "weight": 65,
            "plain": "Directed advice on improving permitting and rapidly facilitating approvals for energy infrastructure.",
            "rationale": "Section 4(b)(ii) directs advice on improving processes for permitting, production, generation, distribution, and transportation of American energy."
          },
          {
            "issueKey": "national_debt",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Said expanded domestic energy production would grow the economy and enable reduction of deficits and debt.",
            "rationale": "Section 1 says using national energy assets will grow the economy, thereby enabling the reduction of deficits and debt."
          },
          {
            "issueKey": "enviro_energy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Directed a strategy to expand reliable and affordable energy production across domestic sources.",
            "rationale": "Section 1 lists crude oil, natural gas, uranium, coal, biofuels, geothermal heat, hydropower, and critical minerals as assets for energy dominance."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-20",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14213 document record, 90 FR 9945",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/20/2025-02928/establishing-the-national-energy-dominance-council",
            "note": "Signed 2025-02-14 and published 2025-02-20 at 90 FR 9945. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14215",
        "executiveOrderNumber": 14215,
        "title": "Ensuring Accountability for All Agencies",
        "actedAt": "2025-02-18",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/24/2025-03063/ensuring-accountability-for-all-agencies",
        "sourceLabel": "Federal Register — Executive Order 14215, 90 FR 10447",
        "frCitation": "90 FR 10447",
        "frDocumentNumber": "2025-03063",
        "publishedAt": "2025-02-24",
        "issues": [
          {
            "issueKey": "checks_balances",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Required independent regulatory agencies to submit significant rules for White House review and placed them under presidential supervision, while carving out Federal Reserve monetary policy.",
            "rationale": "Section 1 requires independent regulatory agencies to submit significant regulatory actions to OIRA. Sections 4 through 6 direct performance standards, apportionment review, and consultation with the Executive Office of the President."
          },
          {
            "issueKey": "civil_service_control",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Made the President and Attorney General's legal interpretations controlling on executive branch employees, including independent agencies.",
            "rationale": "Section 7 says the President and the Attorney General provide authoritative interpretations of law for the executive branch, and employees may not advance a contrary interpretation unless authorized."
          },
          {
            "issueKey": "gov_regulation",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Brought significant regulations of independent agencies under presidential review before publication.",
            "rationale": "Section 1 requires all executive departments and agencies, including independent agencies, to submit proposed and final significant regulatory actions to OIRA before publication."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-24",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14215 document record, 90 FR 10447",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/24/2025-03063/ensuring-accountability-for-all-agencies",
            "note": "Signed 2025-02-18 and published 2025-02-24 at 90 FR 10447. The register's disposition record for this document reads: 'Amends: EO 12866, September 30, 1993'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14217",
        "executiveOrderNumber": 14217,
        "title": "Commencing the Reduction of the Federal Bureaucracy",
        "actedAt": "2025-02-19",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/25/2025-03133/commencing-the-reduction-of-the-federal-bureaucracy",
        "sourceLabel": "Federal Register — Executive Order 14217, 90 FR 10577",
        "frCitation": "90 FR 10577",
        "frDocumentNumber": "2025-03133",
        "publishedAt": "2025-02-25",
        "issues": [
          {
            "issueKey": "cut_spending",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Ordered reduction of listed federal entities to the minimum required by law, rejected funding requests that conflict with that reduction, and terminated advisory committees and fellowship programs.",
            "rationale": "Section 1 says the administration will dramatically reduce the size of the federal government. Section 2 eliminates non-statutory functions of listed entities, directs rejection of that conflict funding requests, and terminates named advisory committees."
          },
          {
            "issueKey": "gov_waste",
            "direction": "advances",
            "isPrimary": false,
            "weight": 75,
            "plain": "Began reducing bureaucracy the order described as unnecessary, including the Presidential Management Fellows Program and Federal Executive Boards.",
            "rationale": "Section 2 directs elimination of Federal Executive Boards and termination of the Presidential Management Fellows Program, and termination of listed advisory committees."
          },
          {
            "issueKey": "federal_workforce_cuts",
            "direction": "advances",
            "isPrimary": false,
            "weight": 65,
            "plain": "Directed listed entities to reduce associated personnel to the minimum required by law and terminated a fellowship hiring program.",
            "rationale": "Section 2(a) directs listed entities to reduce associated personnel to the minimum presence required by law, and section 2(e) terminates the Presidential Management Fellows Program."
          },
          {
            "issueKey": "usaid_foreign_aid",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Directed USAID to terminate the Advisory Committee on Voluntary Foreign Aid.",
            "rationale": "Section 2(f)(i) directs the USAID Administrator to terminate the Advisory Committee on Voluntary Foreign Aid."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-25",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14217 document record, 90 FR 10577",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/25/2025-03133/commencing-the-reduction-of-the-federal-bureaucracy",
            "note": "Signed 2025-02-19 and published 2025-02-25 at 90 FR 10577. The register's disposition record for this document reads: 'Revokes: Memo. of November 13, 1961; EO 13318, November 21, 2003 Amends: EO 13562, December 27, 2010 Amended by: EO 14410, June 3, 2026'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14219",
        "executiveOrderNumber": 14219,
        "title": "Ensuring Lawful Governance and Implementing the President's \"Department of Government Efficiency\" Deregulatory Initiative",
        "actedAt": "2025-02-19",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/25/2025-03138/ensuring-lawful-governance-and-implementing-the-presidents-department-of-government-efficiency",
        "sourceLabel": "Federal Register — Executive Order 14219, 90 FR 10583",
        "frCitation": "90 FR 10583",
        "frDocumentNumber": "2025-03138",
        "publishedAt": "2025-02-25",
        "issues": [
          {
            "issueKey": "gov_regulation",
            "direction": "advances",
            "isPrimary": true,
            "weight": 95,
            "plain": "Directed agencies to review regulations for legal defects and undue burdens and to rescind or modify those identified, with DOGE team leads involved.",
            "rationale": "Section 2 directs agency heads, with DOGE Team Leads, to review regulations and identify classes for rescission or modification, including rules that impose significant costs or unduly burden small business."
          },
          {
            "issueKey": "doge",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Assigned DOGE team leads a role in reviewing regulations and consulting on potential new regulations.",
            "rationale": "Section 2 requires coordination with DOGE Team Leads, and section 4 requires consultation with DOGE Team Leads on potential new regulations."
          },
          {
            "issueKey": "econ_smallbiz",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Included regulations that impose undue burdens on small business among the classes agencies must identify for review.",
            "rationale": "Section 2(a)(vii) lists regulations that impose undue burdens on small business and impede private enterprise and entrepreneurship."
          },
          {
            "issueKey": "energy_production",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Included regulations that unjustifiably impede energy production among the classes agencies must identify.",
            "rationale": "Section 2(a)(vi) lists regulations that harm the national interest by significantly and unjustifiably impeding energy production, among other objectives."
          },
          {
            "issueKey": "checks_balances",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Directed review of regulations that exceed constitutional powers or rest on unlawful delegations of legislative power.",
            "rationale": "Section 1 says ending federal overreach and restoring separation of powers is a priority. Section 2 lists unconstitutional regulations and regulations based on unlawful delegations of legislative power."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-25",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14219 document record, 90 FR 10583",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/25/2025-03138/ensuring-lawful-governance-and-implementing-the-presidents-department-of-government-efficiency",
            "note": "Signed 2025-02-19 and published 2025-02-25 at 90 FR 10583. The register's disposition record for this document reads: 'See: EO 12866, September 30, 1993; EO 13422, January 18, 2007; EO 14158, January 20, 2025; EO 14267, April 9, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14220",
        "executiveOrderNumber": 14220,
        "title": "Addressing the Threat to National Security From Imports of Copper",
        "actedAt": "2025-02-25",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/02/28/2025-03439/addressing-the-threat-to-national-security-from-imports-of-copper",
        "sourceLabel": "Federal Register — Executive Order 14220, 90 FR 11001",
        "frCitation": "90 FR 11001",
        "frDocumentNumber": "2025-03439",
        "publishedAt": "2025-02-28",
        "issues": [
          {
            "issueKey": "tariffs_authority",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Directed a national-security investigation of copper imports under the trade expansion statute, including whether tariffs or quotas are necessary.",
            "rationale": "Section 2 directs the Secretary of Commerce to investigate the national security effects of copper imports. Section 3 requires recommendations that may include tariffs, export controls, or incentives for domestic production."
          },
          {
            "issueKey": "strong_defense",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Framed copper supply as essential to defense applications and directed assessment of defense demand and import dependence.",
            "rationale": "Section 1 says copper plays a vital role in defense applications and that import dependence threatens national security. Section 2 includes defense demand among investigation factors."
          },
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": false,
            "weight": 65,
            "plain": "Ordered review of foreign subsidies, overcapacity, and trade practices affecting domestic copper smelting and refining.",
            "rationale": "Section 2 directs assessment of foreign government subsidies, overcapacity, predatory trade practices, and whether additional measures including tariffs or quotas are necessary."
          },
          {
            "issueKey": "china_policy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Noted that a single foreign producer dominates global copper smelting and refining, as part of the national security investigation.",
            "rationale": "Section 1 says a single foreign producer controls over 50 percent of global smelting capacity and four of the top five refining facilities."
          },
          {
            "issueKey": "permitting_reform",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Called for policy recommendations to strengthen the copper supply chain through permitting reforms.",
            "rationale": "Section 3(b)(iii) requires policy recommendations for strengthening the copper supply chain through strategic investments, permitting reforms, and recycling."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-02-28",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14220 document record, 90 FR 11001",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/02/28/2025-03439/addressing-the-threat-to-national-security-from-imports-of-copper",
            "note": "Signed 2025-02-25 and published 2025-02-28 at 90 FR 11001. The register's disposition record for this document reads: 'See: Proc.10987, October 24, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14223",
        "executiveOrderNumber": 14223,
        "title": "Addressing the Threat to National Security From Imports of Timber, Lumber, and Their Derivative Products",
        "actedAt": "2025-03-01",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/06/2025-03693/addressing-the-threat-to-national-security-from-imports-of-timber-lumber-and-their-derivative",
        "sourceLabel": "Federal Register — Executive Order 14223, 90 FR 11359",
        "frCitation": "90 FR 11359",
        "frDocumentNumber": "2025-03693",
        "publishedAt": "2025-03-06",
        "issues": [
          {
            "issueKey": "tariffs_authority",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Opened a national-security investigation of timber, lumber and wood-product imports under the trade expansion statute, including whether tariffs or quotas are necessary.",
            "rationale": "Section 2 directs the Secretary of Commerce to investigate the national security effects of imports of timber, lumber, and their derivative products. Section 2(b)(vi) asks whether additional measures, including tariffs or quotas, are necessary."
          },
          {
            "issueKey": "strong_defense",
            "direction": "advances",
            "isPrimary": false,
            "weight": 65,
            "plain": "Tied the domestic lumber supply to military construction, noting the military spends over 10 billion dollars a year on construction.",
            "rationale": "Section 1 says wood products are a key input used by the military, which spends over 10 billion dollars each year on construction, and that procurement depends on a robust domestic lumber industry."
          },
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Cited dumped imports and foreign subsidies as threats to the domestic wood products industry and its supply chain.",
            "rationale": "Section 1 says imported timber, lumber, and derivative products are being dumped onto the United States market and cites unfair subsidies and foreign government support."
          },
          {
            "issueKey": "permitting_reform",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Asked for recommendations to strengthen the timber and lumber supply chain through permitting reforms.",
            "rationale": "Section 3(b)(iii) requires policy recommendations for strengthening the timber and lumber supply chain through strategic investments and permitting reforms."
          },
          {
            "issueKey": "housing_build",
            "direction": "advances",
            "isPrimary": false,
            "weight": 35,
            "plain": "Framed domestic wood products as a key input for civilian construction, including home building.",
            "rationale": "Section 1 says the wood products industry plays a vital role in downstream civilian industries, including construction."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-06",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14223 document record, 90 FR 11359",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/06/2025-03693/addressing-the-threat-to-national-security-from-imports-of-timber-lumber-and-their-derivative",
            "note": "Signed 2025-03-01 and published 2025-03-06 at 90 FR 11359. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14225",
        "executiveOrderNumber": 14225,
        "title": "Immediate Expansion of American Timber Production",
        "actedAt": "2025-03-01",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/06/2025-03695/immediate-expansion-of-american-timber-production",
        "sourceLabel": "Federal Register — Executive Order 14225, 90 FR 11365",
        "frCitation": "90 FR 11365",
        "frDocumentNumber": "2025-03695",
        "publishedAt": "2025-03-06",
        "issues": [
          {
            "issueKey": "lands_energy",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Directed faster timber sales and forest management on federal lands, including a four-year target for timber offered from Bureau of Land Management and Forest Service lands.",
            "rationale": "Section 2(c) requires a plan setting a target for the annual amount of timber offered for sale over the next four years from federal lands managed by the BLM and the USFS. Section 2(a) calls for guidance to increase timber production."
          },
          {
            "issueKey": "permitting_reform",
            "direction": "advances",
            "isPrimary": false,
            "weight": 75,
            "plain": "Ordered agencies to remove delays in timber permitting and to use environmental review exclusions for timber, forest management, and wildfire risk reduction.",
            "rationale": "Section 3 directs agencies to eliminate undue delays in permitting related to timber production. Section 2(e) and 2(f) direct consideration of categorical exclusions under the National Environmental Policy Act."
          },
          {
            "issueKey": "disaster_resilience",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Linked expanded timber production and forest management to wildfire risk reduction that can save lives and communities.",
            "rationale": "Section 1 says forest management and wildfire risk reduction projects can save American lives and communities, and says onerous federal policies contributed to wildfire disasters."
          },
          {
            "issueKey": "rural_ag",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Aimed to expand domestic timber, lumber, paper, and wood-product production and the jobs tied to it.",
            "rationale": "Section 1 says timber production is critical to the nation's well-being and that reliance on imported lumber exported jobs and prosperity."
          },
          {
            "issueKey": "housing_build",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Said limits on domestic timber supply increased the cost of construction.",
            "rationale": "Section 1 says the inability to fully use the domestic timber supply increased the cost of construction and energy."
          },
          {
            "issueKey": "tribal_consultation",
            "direction": "advances",
            "isPrimary": false,
            "weight": 35,
            "plain": "Named agreements with Indian tribes under the Tribal Forest Protection Act among the tools for increasing timber production.",
            "rationale": "Section 2(a) lists agreements or contracts with Indian tribes under the Tribal Forest Protection Act as tools to facilitate increased timber production."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-06",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14225 document record, 90 FR 11365",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/06/2025-03695/immediate-expansion-of-american-timber-production",
            "note": "Signed 2025-03-01 and published 2025-03-06 at 90 FR 11365. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14226",
        "executiveOrderNumber": 14226,
        "title": "Amendment to Duties To Address the Flow of Illicit Drugs Across Our Northern Border",
        "actedAt": "2025-03-02",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/06/2025-03728/amendment-to-duties-to-address-the-flow-of-illicit-drugs-across-our-northern-border",
        "sourceLabel": "Federal Register — Executive Order 14226, 90 FR 11369",
        "frCitation": "90 FR 11369",
        "frDocumentNumber": "2025-03728",
        "publishedAt": "2025-03-06",
        "issues": [
          {
            "issueKey": "tariffs_authority",
            "direction": "advances",
            "isPrimary": true,
            "weight": 70,
            "plain": "Kept duty-free treatment for low-value Canadian shipments in place until the Commerce Secretary confirms systems can collect the northern border duties.",
            "rationale": "Section 1 revises section 2(h) of Executive Order 14193 so duty-free de minimis treatment remains available until the Secretary of Commerce notifies the President that adequate systems are in place to collect the tariff revenue."
          },
          {
            "issueKey": "immig_fentanyl",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Amended the order that imposed duties to address the flow of illicit drugs across the northern border.",
            "rationale": "The order amends Executive Order 14193, Imposing Duties To Address the Flow of Illicit Drugs Across Our Northern Border, as amended by Executive Order 14197."
          },
          {
            "issueKey": "border_security",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Adjusted how the northern border drug duties apply to low-value imports from Canada.",
            "rationale": "Section 1 ties the timing of ending duty-free de minimis treatment to the ability to collect the duties imposed under the northern border order."
          },
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Set the condition under which low-value imports from Canada would lose duty-free treatment.",
            "rationale": "Section 1 provides that duty-free de minimis treatment ceases once adequate systems are in place to process and collect the applicable tariff revenue."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-06",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14226 document record, 90 FR 11369",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/06/2025-03728/amendment-to-duties-to-address-the-flow-of-illicit-drugs-across-our-northern-border",
            "note": "Signed 2025-03-02 and published 2025-03-06 at 90 FR 11369. The register's disposition record for this document reads: 'See: EO 14197, February 3, 2025; EO 14289, April 29, 2025; EO 14324, July 30, 2025 Amends: EO 14193, February 1, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14227",
        "executiveOrderNumber": 14227,
        "title": "Amendment to Duties To Address the Situation at Our Southern Border",
        "actedAt": "2025-03-02",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/06/2025-03729/amendment-to-duties-to-address-the-situation-at-our-southern-border",
        "sourceLabel": "Federal Register — Executive Order 14227, 90 FR 11371",
        "frCitation": "90 FR 11371",
        "frDocumentNumber": "2025-03729",
        "publishedAt": "2025-03-06",
        "issues": [
          {
            "issueKey": "tariffs_authority",
            "direction": "advances",
            "isPrimary": true,
            "weight": 70,
            "plain": "Kept duty-free treatment for low-value Mexican shipments in place until the Commerce Secretary confirms systems can collect the southern border duties.",
            "rationale": "Section 1 revises section 2(g) of Executive Order 14194 so duty-free de minimis treatment remains available until the Secretary of Commerce notifies the President that adequate systems are in place to collect the tariff revenue."
          },
          {
            "issueKey": "border_security",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Amended the order that imposed duties to address the situation at the southern border.",
            "rationale": "The order amends Executive Order 14194, Imposing Duties to Address the Situation at Our Southern Border, as amended by Executive Order 14198."
          },
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Set the condition under which low-value imports from Mexico would lose duty-free treatment.",
            "rationale": "Section 1 provides that duty-free de minimis treatment ceases once adequate systems are in place to process and collect the applicable tariff revenue."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-06",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14227 document record, 90 FR 11371",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/06/2025-03729/amendment-to-duties-to-address-the-situation-at-our-southern-border",
            "note": "Signed 2025-03-02 and published 2025-03-06 at 90 FR 11371. The register's disposition record for this document reads: 'See: EO 14198, February 3, 2025; EO 14257, April 2, 2025; EO 14289, April 29, 2025; EO 14324, July 30, 2025 Amends: EO 14194, February 1, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14229",
        "executiveOrderNumber": 14229,
        "title": "Honoring Jocelyn Nungaray",
        "actedAt": "2025-03-04",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/10/2025-03869/honoring-jocelyn-nungaray",
        "sourceLabel": "Federal Register — Executive Order 14229, 90 FR 11585",
        "frCitation": "90 FR 11585",
        "frDocumentNumber": "2025-03869",
        "publishedAt": "2025-03-10",
        "issues": [
          {
            "issueKey": "border_security",
            "direction": "advances",
            "isPrimary": true,
            "weight": 70,
            "plain": "Renamed a national wildlife refuge for Jocelyn Nungaray and tied her murder to the prior administration's border policies.",
            "rationale": "Section 1 says open-border policies are responsible for murders of American citizens and describes the two men charged with her murder as released into the United States after being apprehended near the border. Section 2 renames the refuge."
          },
          {
            "issueKey": "tough_on_crime",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Commemorated a 12 year old girl murdered in Houston, in a case where two alleged gang members were charged.",
            "rationale": "Section 1 describes the murder of Jocelyn Nungaray and says two alleged Tren de Aragua gang members have been charged with her murder."
          },
          {
            "issueKey": "america_first",
            "direction": "advances",
            "isPrimary": false,
            "weight": 35,
            "plain": "Placed the renamed refuge along the Gulf of America near her home in Texas.",
            "rationale": "Section 1 refers to the refuge as a scenic area along the Gulf of America near Jocelyn's home in Texas."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-10",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14229 document record, 90 FR 11585",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/10/2025-03869/honoring-jocelyn-nungaray",
            "note": "Signed 2025-03-04 and published 2025-03-10 at 90 FR 11585. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14230",
        "executiveOrderNumber": 14230,
        "title": "Addressing Risks From Perkins Coie LLP",
        "actedAt": "2025-03-06",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/11/2025-03989/addressing-risks-from-perkins-coie-llp",
        "sourceLabel": "Federal Register — Executive Order 14230, 90 FR 11781",
        "frCitation": "90 FR 11781",
        "frDocumentNumber": "2025-03989",
        "publishedAt": "2025-03-11",
        "issues": [
          {
            "issueKey": "end_dei",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Suspended security clearances and moved to end federal contracts and benefits for Perkins Coie, citing the firm's race-based hiring quotas, and ordered a review of large law firms for race and sex discrimination.",
            "rationale": "Section 1 cites Perkins Coie's hiring and promotion quotas. Section 2 suspends clearances. Section 3 directs review and termination of contracts. Section 4 directs the EEOC and Attorney General to review large law firms for compliance with nondiscrimination laws."
          },
          {
            "issueKey": "election_integrity",
            "direction": "advances",
            "isPrimary": false,
            "weight": 65,
            "plain": "Cited the firm's role in the 2016 dossier and its challenges to election laws as grounds for the action.",
            "rationale": "Section 1 says Perkins Coie hired Fusion GPS, which manufactured a false dossier, and worked to judicially overturn election laws."
          },
          {
            "issueKey": "voter_id",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Cited the firm's litigation against election laws requiring voter identification.",
            "rationale": "Section 1 says Perkins Coie worked to judicially overturn election laws, including those requiring voter identification."
          },
          {
            "issueKey": "justice_balance",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Tied the action to ending the weaponization of the federal government and aligned agency funding decisions with that order.",
            "rationale": "Section 3(b)(ii) directs agencies to align funding decisions with executive actions, especially Executive Order 14147, Ending the Weaponization of the Federal Government."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-11",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14230 document record, 90 FR 11781",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/11/2025-03989/addressing-risks-from-perkins-coie-llp",
            "note": "Signed 2025-03-06 and published 2025-03-11 at 90 FR 11781. The register's disposition record for this document reads: 'See: EO 14147, January 20, 2025; EO 14237, March 14, 2025; EO 14250, March 27, 2025; EO 14246, March 25, 2025; EO 14263, April 9, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14231",
        "executiveOrderNumber": 14231,
        "title": "Amendment to Duties To Address the Flow of Illicit Drugs Across Our Northern Border",
        "actedAt": "2025-03-06",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/11/2025-03990/amendment-to-duties-to-address-the-flow-of-illicit-drugs-across-our-northern-border",
        "sourceLabel": "Federal Register — Executive Order 14231, 90 FR 11785",
        "frCitation": "90 FR 11785",
        "frDocumentNumber": "2025-03990",
        "publishedAt": "2025-03-11",
        "issues": [
          {
            "issueKey": "tariffs_prices",
            "direction": "advances",
            "isPrimary": true,
            "weight": 70,
            "plain": "Exempted Canadian goods that qualify under the North American trade agreement from the northern border duties and cut the extra duty on potash from 25 percent to 10 percent.",
            "rationale": "Section 2(a) exempts articles entered free of duty as a good of Canada under the trade agreement. Section 2(b) reduces the additional rate of duty on potash to 10 percent in lieu of 25 percent."
          },
          {
            "issueKey": "econ_workers",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Made the change to minimize disruption to the American automotive industry and automotive workers.",
            "rationale": "Section 1 says the adjustment is appropriate to minimize disruption to the United States automotive industry and automotive workers."
          },
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Adjusted the northern border duties to account for automotive parts that cross North American borders.",
            "rationale": "Section 1 notes that the automotive industry trades substantial volumes of parts and components across the borders."
          },
          {
            "issueKey": "rural_ag",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Lowered the extra duty on potash, a fertilizer input used by farmers.",
            "rationale": "Section 2(b) reduces the additional rate of duty on potash that is not exempt to 10 percent."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-11",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14231 document record, 90 FR 11785",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/11/2025-03990/amendment-to-duties-to-address-the-flow-of-illicit-drugs-across-our-northern-border",
            "note": "Signed 2025-03-06 and published 2025-03-11 at 90 FR 11785. The register's disposition record for this document reads: 'See: EO 14193, February 1, 2025; EO 14257, April 2, 2025; EO 14289, April 29, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14232",
        "executiveOrderNumber": 14232,
        "title": "Amendment to Duties To Address the Flow of Illicit Drugs Across Our Southern Border",
        "actedAt": "2025-03-06",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/11/2025-03991/amendment-to-duties-to-address-the-flow-of-illicit-drugs-across-our-southern-border",
        "sourceLabel": "Federal Register — Executive Order 14232, 90 FR 11787",
        "frCitation": "90 FR 11787",
        "frDocumentNumber": "2025-03991",
        "publishedAt": "2025-03-11",
        "issues": [
          {
            "issueKey": "tariffs_prices",
            "direction": "advances",
            "isPrimary": true,
            "weight": 70,
            "plain": "Exempted Mexican goods that qualify under the North American trade agreement from the southern border duties and cut the extra duty on potash from 25 percent to 10 percent.",
            "rationale": "Section 2(a) exempts articles entered free of duty as a good of Mexico under the trade agreement. Section 2(b) reduces the additional rate of duty on potash to 10 percent in lieu of 25 percent."
          },
          {
            "issueKey": "econ_workers",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Made the change to minimize disruption to the American automotive industry and automotive workers.",
            "rationale": "Section 1 says the adjustment is appropriate to minimize disruption to the United States automotive industry and automotive workers."
          },
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Adjusted the southern border duties to account for automotive parts that cross North American borders.",
            "rationale": "Section 1 notes that the automotive industry trades substantial volumes of parts and components across the borders."
          },
          {
            "issueKey": "rural_ag",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Lowered the extra duty on potash, a fertilizer input used by farmers.",
            "rationale": "Section 2(b) reduces the additional rate of duty on potash that is not exempt to 10 percent."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-11",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14232 document record, 90 FR 11787",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/11/2025-03991/amendment-to-duties-to-address-the-flow-of-illicit-drugs-across-our-southern-border",
            "note": "Signed 2025-03-06 and published 2025-03-11 at 90 FR 11787. The register's disposition record for this document reads: 'See: EO 14194, February 1, 2025; EO 14289, April 29, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14234",
        "executiveOrderNumber": 14234,
        "title": "Establishing the White House Task Force on the FIFA World Cup 2026",
        "actedAt": "2025-03-07",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/12/2025-04102/establishing-the-white-house-task-force-on-the-fifa-world-cup-2026",
        "sourceLabel": "Federal Register — Executive Order 14234, 90 FR 11883",
        "frCitation": "90 FR 11883",
        "frDocumentNumber": "2025-04102",
        "publishedAt": "2025-03-12",
        "issues": [
          {
            "issueKey": "travel_tourism",
            "direction": "advances",
            "isPrimary": true,
            "weight": 75,
            "plain": "Created a White House task force to coordinate federal preparations for the 2026 FIFA World Cup and the 2025 Club World Cup, citing tourism.",
            "rationale": "Section 1 says the event presents an opportunity to showcase hospitality while promoting economic growth and tourism through sport. Section 2 establishes the task force."
          },
          {
            "issueKey": "econ_growth",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Framed hosting the World Cup as a chance to promote economic growth.",
            "rationale": "Section 1 says the event presents an opportunity to promote economic growth and tourism through sport."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-12",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14234 document record, 90 FR 11883",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/12/2025-04102/establishing-the-white-house-task-force-on-the-fifa-world-cup-2026",
            "note": "Signed 2025-03-07 and published 2025-03-12 at 90 FR 11883. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14235",
        "executiveOrderNumber": 14235,
        "title": "Restoring Public Service Loan Forgiveness",
        "actedAt": "2025-03-07",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/12/2025-04103/restoring-public-service-loan-forgiveness",
        "sourceLabel": "Federal Register — Executive Order 14235, 90 FR 11885",
        "frCitation": "90 FR 11885",
        "frDocumentNumber": "2025-04103",
        "publishedAt": "2025-03-12",
        "issues": [
          {
            "issueKey": "student_debt_college_access",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 80,
            "plain": "Directed the Education Secretary to exclude from Public Service Loan Forgiveness people employed by organizations whose activities have a substantial illegal purpose.",
            "rationale": "Section 2 directs the Secretary of Education to propose revisions to the Public Service Loan Forgiveness rules so the definition of public service excludes organizations engaged in listed activities."
          },
          {
            "issueKey": "border_security",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Listed aiding violations of federal immigration laws among the activities that would disqualify an employer from the forgiveness program.",
            "rationale": "Section 2(a) lists aiding or abetting violations of federal immigration laws."
          },
          {
            "issueKey": "tough_on_crime",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Listed support for terrorism, child abuse, and patterns of trespass, vandalism, and obstruction of highways among disqualifying activities.",
            "rationale": "Section 2(b), 2(c), and 2(e) list supporting terrorism, child abuse, and patterns of violating state tort laws such as vandalism and obstruction of highways."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-12",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14235 document record, 90 FR 11885",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/12/2025-04103/restoring-public-service-loan-forgiveness",
            "note": "Signed 2025-03-07 and published 2025-03-12 at 90 FR 11885. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14236",
        "executiveOrderNumber": 14236,
        "title": "Additional Rescissions of Harmful Executive Orders and Actions",
        "actedAt": "2025-03-14",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/20/2025-04866/additional-rescissions-of-harmful-executive-orders-and-actions",
        "sourceLabel": "Federal Register — Executive Order 14236, 90 FR 13037",
        "frCitation": "90 FR 13037",
        "frDocumentNumber": "2025-04866",
        "publishedAt": "2025-03-20",
        "issues": [
          {
            "issueKey": "minimum_wage",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 70,
            "plain": "Revoked the prior order that raised the minimum wage for federal contractors.",
            "rationale": "Section 2(d) revokes Executive Order 14026 of April 27, 2021, Increasing the Minimum Wage for Federal Contractors."
          },
          {
            "issueKey": "climate_action",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 60,
            "plain": "Revoked presidential determinations that used the Defense Production Act for solar modules, insulation, electrolyzers, fuel cells, and electric heat pumps.",
            "rationale": "Section 2(g) through 2(j) revoke Presidential Determinations 2022-15, 2022-16, 2022-17, and 2022-18 on solar photovoltaic modules, insulation, electrolyzers and fuel cells, and electric heat pumps."
          },
          {
            "issueKey": "lgbtq_rights",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 55,
            "plain": "Revoked the prior memorandum on advancing the human rights of lesbian, gay, bisexual, transgender, queer, and intersex persons around the world.",
            "rationale": "Section 2(c) revokes the Presidential Memorandum of February 4, 2021, Advancing the Human Rights of Lesbian, Gay, Bisexual, Transgender, Queer, and Intersex Persons Around the World."
          },
          {
            "issueKey": "tribal_consultation",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 50,
            "plain": "Revoked the prior order on reforming federal funding and support for tribal nations.",
            "rationale": "Section 2(p) revokes Executive Order 14112, Reforming Federal Funding and Support for Tribal Nations to Better Embrace Our Trust Responsibilities and Promote the Next Era of Tribal Self-Determination."
          },
          {
            "issueKey": "pandemic_preparedness",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 50,
            "plain": "Revoked the prior order on a data-driven response to COVID-19 and future high-consequence public health threats.",
            "rationale": "Section 2(a) revokes Executive Order 13994, Ensuring a Data-Driven Response to COVID-19 and Future High-Consequence Public Health Threats."
          },
          {
            "issueKey": "econ_workers",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 45,
            "plain": "Revoked prior actions on registered apprenticeships, investing in American workers, and worker empowerment globally.",
            "rationale": "Section 2(q) revokes Executive Order 14119 on registered apprenticeships, section 2(r) revokes Executive Order 14126 on investing in American workers, and section 2(o) revokes the November 16, 2023 memorandum on worker empowerment."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-20",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14236 document record, 90 FR 13037",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/20/2025-04866/additional-rescissions-of-harmful-executive-orders-and-actions",
            "note": "Signed 2025-03-14 and published 2025-03-20 at 90 FR 13037. The register's disposition record for this document reads: 'Revokes: EO 13994, January 21, 2021; National Security Memo. 3, February 4, 2021; Memo. of February 4, 2021; EO 14026, April 27, 2021; Memo. of March 31, 2022; Presidential Determination No. 2022–13, May 18, 2022; Presidential Determination No. 2022–15, June 6, 2022; Presidential Determination No. 2022–16, June 6, 2022; Presidential Determination No. 2022–17, June 6, 2022; Presidential Determination No. 2022–18, June 6, 2022; EO 14081, September 12, 2022; Memo. of January 17, 2023; National Security Memorandum 18, February 23, 2023; Memo. of February 27, 2023; Memo. of November 16, 2023; EO 14112, December 6, 2023; EO 14119, March 6, 2024; EO 14126, September 6, 2024'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14237",
        "executiveOrderNumber": 14237,
        "title": "Addressing Risks From Paul Weiss",
        "actedAt": "2025-03-14",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/20/2025-04867/addressing-risks-from-paul-weiss",
        "sourceLabel": "Federal Register — Executive Order 14237, 90 FR 13039",
        "frCitation": "90 FR 13039",
        "frDocumentNumber": "2025-04867",
        "publishedAt": "2025-03-20",
        "issues": [
          {
            "issueKey": "end_dei",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Suspended security clearances and moved to end federal contracts and benefits for Paul Weiss, citing race and sex based targets at the firm.",
            "rationale": "Section 1 says Paul Weiss discriminates on the basis of race and makes decisions around targets based on race and sex. Sections 2 and 3 suspend clearances and direct review of contracts. This order was later revoked by Executive Order 14244."
          },
          {
            "issueKey": "justice_balance",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Cited a former partner's prosecution work and tied agency funding decisions to ending weaponization of the federal government.",
            "rationale": "Section 1 describes the hiring of Mark Pomerantz and his work in the Manhattan District Attorney's office. Section 3(b)(ii) cites Executive Order 14147, Ending the Weaponization of the Federal Government."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-20",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14237 document record, 90 FR 13039",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/20/2025-04867/addressing-risks-from-paul-weiss",
            "note": "Signed 2025-03-14 and published 2025-03-20 at 90 FR 13039. That the order stood is a fact about the record and is reported separately from what ended it, which is the row below. This describes the document's status in the register and is not a statement about any challenge to it."
          },
          {
            "status": "rescinded",
            "effectiveAt": "2025-03-21",
            "authority": "Executive Order 14244 of March 21, 2025, signed by the President",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14237 document record, disposition notes",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/20/2025-04867/addressing-risks-from-paul-weiss",
            "note": "The disposition note on the register's own record for this document reads: 'See: EO 14147, January 20, 2025; EO 14230, March 6, 2025 Revoked by: EO 14244, March 21, 2025'. Executive Order 14244, Addressing Remedial Action by Paul Weiss, revoked this order seven days after it was signed, so the order no longer stands. Revocation by later presidential action is not a statement about any challenge to the order."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14238",
        "executiveOrderNumber": 14238,
        "title": "Continuing the Reduction of the Federal Bureaucracy",
        "actedAt": "2025-03-14",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/20/2025-04868/continuing-the-reduction-of-the-federal-bureaucracy",
        "sourceLabel": "Federal Register — Executive Order 14238, 90 FR 13043",
        "frCitation": "90 FR 13043",
        "frDocumentNumber": "2025-04868",
        "publishedAt": "2025-03-20",
        "issues": [
          {
            "issueKey": "cut_spending",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Ordered seven federal entities reduced to the minimum required by law and directed budget reviewers to reject funding requests that conflict with that reduction.",
            "rationale": "Section 2(a) lists the Federal Mediation and Conciliation Service, U.S. Agency for Global Media, Wilson Center, Institute of Museum and Library Services, U.S. Interagency Council on Homelessness, CDFI Fund, and Minority Business Development Agency. Section 2(c) directs rejection of in conflict funding requests."
          },
          {
            "issueKey": "gov_waste",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Continued reducing parts of the federal bureaucracy the order described as unnecessary.",
            "rationale": "Section 1 says the order continues the reduction in the elements of the Federal bureaucracy that the President has determined are unnecessary."
          },
          {
            "issueKey": "federal_workforce_cuts",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Directed the listed entities to reduce associated personnel to the minimum presence required by law.",
            "rationale": "Section 2(a) says such entities shall reduce the performance of their statutory functions and associated personnel to the minimum presence and function required by law."
          },
          {
            "issueKey": "homeless",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 40,
            "plain": "Included the United States Interagency Council on Homelessness among the entities to be reduced to the minimum required by law.",
            "rationale": "Section 2(a)(v) lists the United States Interagency Council on Homelessness."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-20",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14238 document record, 90 FR 13043",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/20/2025-04868/continuing-the-reduction-of-the-federal-bureaucracy",
            "note": "Signed 2025-03-14 and published 2025-03-20 at 90 FR 13043. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14239",
        "executiveOrderNumber": 14239,
        "title": "Achieving Efficiency Through State and Local Preparedness",
        "actedAt": "2025-03-18",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/21/2025-04973/achieving-efficiency-through-state-and-local-preparedness",
        "sourceLabel": "Federal Register — Executive Order 14239, 90 FR 13267",
        "frCitation": "90 FR 13267",
        "frDocumentNumber": "2025-04973",
        "publishedAt": "2025-03-21",
        "issues": [
          {
            "issueKey": "disaster_resilience",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Ordered a National Resilience Strategy, a National Risk Register, and reviews of preparedness and critical infrastructure policy, shifting responsibility toward state and local governments.",
            "rationale": "Section 3(a) directs publication of a National Resilience Strategy. Section 3(d) directs review of preparedness and response policies. Section 3(e) directs a National Risk Register."
          },
          {
            "issueKey": "states_federal_power",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Made it policy that state and local governments and individuals play a larger role in national resilience and preparedness.",
            "rationale": "Section 2 says it is the policy of the United States that State and local governments and individuals play a more active and significant role in national resilience and preparedness."
          },
          {
            "issueKey": "cybersecurity",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Named cyber attacks among the risks that local preparedness and infrastructure choices are meant to address.",
            "rationale": "Section 1 lists cyber attacks, wildfires, hurricanes, and space weather among the risks addressed by local decisions and investments."
          },
          {
            "issueKey": "infrastructure",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Directed a review of critical infrastructure policies to move toward a risk-informed, more resilient posture.",
            "rationale": "Section 3(b) directs a review of critical infrastructure policies and recommendations to achieve a more resilient posture."
          },
          {
            "issueKey": "free_speech",
            "direction": "advances",
            "isPrimary": false,
            "weight": 35,
            "plain": "Excluded policies on misinformation and disinformation from the critical infrastructure review, citing the order on free speech and federal censorship.",
            "rationale": "Section 3(b) says critical infrastructure policies do not include policies related to purported misinformation, disinformation, or malinformation, which should be reevaluated in line with Executive Order 14149."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-21",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14239 document record, 90 FR 13267",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/21/2025-04973/achieving-efficiency-through-state-and-local-preparedness",
            "note": "Signed 2025-03-18 and published 2025-03-21 at 90 FR 13267. The register's disposition record for this document reads: 'See: EO 12656, November 18, 1988; EO 13618, July 6, 2012; EO 13961, December 7, 2020; EO 14017, February 24, 2021; EO 14123, June 14, 2024; EO 14146, January 19, 2025; EO 14149, January 20, 2025; EO 14180; January 24, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14240",
        "executiveOrderNumber": 14240,
        "title": "Eliminating Waste and Saving Taxpayer Dollars by Consolidating Procurement",
        "actedAt": "2025-03-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/25/2025-05197/eliminating-waste-and-saving-taxpayer-dollars-by-consolidating-procurement",
        "sourceLabel": "Federal Register — Executive Order 14240, 90 FR 13671",
        "frCitation": "90 FR 13671",
        "frDocumentNumber": "2025-05197",
        "publishedAt": "2025-03-25",
        "issues": [
          {
            "issueKey": "gov_waste",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Directed agencies to propose moving procurement of common goods and services to the General Services Administration to eliminate waste and duplication.",
            "rationale": "Section 1 says consolidating domestic federal procurement in the General Services Administration will eliminate waste and duplication. Section 3 requires proposals and a comprehensive plan."
          },
          {
            "issueKey": "cut_spending",
            "direction": "advances",
            "isPrimary": false,
            "weight": 65,
            "plain": "Aimed to save taxpayer dollars on roughly 490 billion dollars a year in federal contracts for common goods and services.",
            "rationale": "Section 1 says the Federal Government spends approximately 490 billion dollars per year on contracts for common goods and services and frames consolidation as saving taxpayer dollars."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-25",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14240 document record, 90 FR 13671",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/25/2025-05197/eliminating-waste-and-saving-taxpayer-dollars-by-consolidating-procurement",
            "note": "Signed 2025-03-20 and published 2025-03-25 at 90 FR 13671. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14241",
        "executiveOrderNumber": 14241,
        "title": "Immediate Measures To Increase American Mineral Production",
        "actedAt": "2025-03-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/25/2025-05212/immediate-measures-to-increase-american-mineral-production",
        "sourceLabel": "Federal Register — Executive Order 14241, 90 FR 13673",
        "frCitation": "90 FR 13673",
        "frDocumentNumber": "2025-05212",
        "publishedAt": "2025-03-25",
        "issues": [
          {
            "issueKey": "lands_energy",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Directed identification of federal lands with mineral deposits, made mineral production the priority use there, and opened Defense and Energy sites to commercial mineral projects.",
            "rationale": "Section 5(a) directs the Secretary of the Interior to prioritize mineral production as the primary land use on federal lands known to hold mineral deposits. Section 5(b) and 5(c) direct identification of sites and extended use leases."
          },
          {
            "issueKey": "permitting_reform",
            "direction": "advances",
            "isPrimary": false,
            "weight": 75,
            "plain": "Ordered agencies to identify mineral projects that can be approved immediately, expedite permits, and list projects for expedited review on the permitting dashboard.",
            "rationale": "Section 3(a) directs agencies to identify priority projects and expedite permits. Section 3(b) directs submission of projects for the Permitting Dashboard and expedited review schedules."
          },
          {
            "issueKey": "energy_production",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Defined minerals to include uranium and used the national energy emergency to support domestic mineral production.",
            "rationale": "Section 2(a) includes uranium, copper, potash, and gold. Section 6(b) invokes the national emergency declared in Executive Order 14156."
          },
          {
            "issueKey": "strong_defense",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Delegated Defense Production Act authority to the Defense Secretary for domestic mineral production and added mineral production as a priority for the defense industrial base program.",
            "rationale": "Section 1 says defense capabilities rely on a secure mineral supply. Section 6(b) delegates Defense Production Act authority and adds mineral production as a priority industrial capability."
          },
          {
            "issueKey": "econ_growth",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Framed domestic mineral production as a source of jobs and a way to reduce reliance on foreign nations.",
            "rationale": "Section 1 says mineral resources can create jobs, fuel prosperity, and reduce reliance on foreign nations."
          },
          {
            "issueKey": "econ_smallbiz",
            "direction": "advances",
            "isPrimary": false,
            "weight": 35,
            "plain": "Directed the Small Business Administration to recommend legislation and rules supporting financing for small businesses in mineral production.",
            "rationale": "Section 6(h) directs the SBA Administrator to recommend legislation and take steps on regulations to support financings to domestic small businesses engaged in mineral production."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-25",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14241 document record, 90 FR 13673",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/25/2025-05212/immediate-measures-to-increase-american-mineral-production",
            "note": "Signed 2025-03-20 and published 2025-03-25 at 90 FR 13673. The register's disposition record for this document reads: 'Amended by: EO 14261, April 8, 2025 See: EO 14386, February 11, 2026; Presidential Determination No. 2026-19, July 30, 2026'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14243",
        "executiveOrderNumber": 14243,
        "title": "Stopping Waste, Fraud, and Abuse by Eliminating Information Silos",
        "actedAt": "2025-03-20",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/25/2025-05214/stopping-waste-fraud-and-abuse-by-eliminating-information-silos",
        "sourceLabel": "Federal Register — Executive Order 14243, 90 FR 13681",
        "frCitation": "90 FR 13681",
        "frDocumentNumber": "2025-05214",
        "publishedAt": "2025-03-25",
        "issues": [
          {
            "issueKey": "gov_waste",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Ordered agencies to give designated officials full access to unclassified records and to share data across agencies to detect overpayments and fraud.",
            "rationale": "Section 1 says removing barriers to data access is a step toward eliminating duplication and detecting overpayments and fraud. Section 3(a) requires full and prompt access to unclassified agency records."
          },
          {
            "issueKey": "audit_spending",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Directed access to unemployment payment records and to data from state programs that receive federal funding, to find waste, fraud, and abuse.",
            "rationale": "Section 3(c) requires access to data from state programs that receive federal funding. Section 3(d) requires Labor Department access to unemployment data and payment records."
          },
          {
            "issueKey": "gov_transparency",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Directed a review of classification policies to see whether materials are classified beyond what national security requires.",
            "rationale": "Section 3(f) directs review of classified information policies and recommendations on whether any should be eliminated or modified."
          },
          {
            "issueKey": "privacy_rights",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 40,
            "plain": "Directed agencies to remove guidance that limits sharing of unclassified records within and across agencies.",
            "rationale": "Section 3(b) directs agencies to rescind or modify guidance that serves as a barrier to sharing unclassified information, and to review system of records notices."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-25",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14243 document record, 90 FR 13681",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/25/2025-05214/stopping-waste-fraud-and-abuse-by-eliminating-information-silos",
            "note": "Signed 2025-03-20 and published 2025-03-25 at 90 FR 13681. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14244",
        "executiveOrderNumber": 14244,
        "title": "Addressing Remedial Action by Paul Weiss",
        "actedAt": "2025-03-21",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/26/2025-05291/addressing-remedial-action-by-paul-weiss",
        "sourceLabel": "Federal Register — Executive Order 14244, 90 FR 13685",
        "frCitation": "90 FR 13685",
        "frDocumentNumber": "2025-05291",
        "publishedAt": "2025-03-26",
        "issues": [
          {
            "issueKey": "end_dei",
            "direction": "advances",
            "isPrimary": true,
            "weight": 65,
            "plain": "Revoked the order targeting Paul Weiss after the firm agreed to merit-based hiring, promotion, and retention instead of diversity, equity, and inclusion policies.",
            "rationale": "Section 1 says Paul Weiss committed to merit-based hiring, promotion, and retention, instead of diversity, equity, and inclusion policies. Section 2 revokes Executive Order 14237."
          },
          {
            "issueKey": "veterans",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Noted the firm's commitment of pro bono legal services to causes including assisting veterans.",
            "rationale": "Section 1 says Paul Weiss agreed to dedicate the equivalent of 40 million dollars in pro bono legal services to causes including assisting veterans."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-26",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14244 document record, 90 FR 13685",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/26/2025-05291/addressing-remedial-action-by-paul-weiss",
            "note": "Signed 2025-03-21 and published 2025-03-26 at 90 FR 13685. The register's disposition record for this document reads: 'Revokes: EO 14237, March 14, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14246",
        "executiveOrderNumber": 14246,
        "title": "Addressing Risks From Jenner & Block",
        "actedAt": "2025-03-25",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/28/2025-05519/addressing-risks-from-jenner-and-block",
        "sourceLabel": "Federal Register — Executive Order 14246, 90 FR 13997",
        "frCitation": "90 FR 13997",
        "frDocumentNumber": "2025-05519",
        "publishedAt": "2025-03-28",
        "issues": [
          {
            "issueKey": "end_dei",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Suspended security clearances and moved to end federal contracts and benefits for Jenner and Block, citing race-based targets at the firm.",
            "rationale": "Section 1 says Jenner discriminates based on race, including through race-based targets. Sections 2 and 3 suspend clearances and direct review of contracts."
          },
          {
            "issueKey": "justice_balance",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Cited the rehiring of Andrew Weissmann and partisan lawfare, and tied funding decisions to ending weaponization of the federal government.",
            "rationale": "Section 1 criticizes partisan lawfare and the rehiring of Andrew Weissmann. Section 3(b)(ii) cites Executive Order 14147."
          },
          {
            "issueKey": "border_security",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Cited the firm's support for obstructing efforts to prevent illegal aliens from committing crimes and trafficking drugs.",
            "rationale": "Section 1 says Jenner backs the obstruction of efforts to prevent illegal aliens from committing crimes and trafficking drugs."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-28",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14246 document record, 90 FR 13997",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/28/2025-05519/addressing-risks-from-jenner-and-block",
            "note": "Signed 2025-03-25 and published 2025-03-28 at 90 FR 13997. The register's disposition record for this document reads: 'See: EO 14147, January 20, 2025; EO 14230, March 6, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14247",
        "executiveOrderNumber": 14247,
        "title": "Modernizing Payments To and From America's Bank Account",
        "actedAt": "2025-03-25",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/28/2025-05522/modernizing-payments-to-and-from-americas-bank-account",
        "sourceLabel": "Federal Register — Executive Order 14247, 90 FR 14001",
        "frCitation": "90 FR 14001",
        "frDocumentNumber": "2025-05522",
        "publishedAt": "2025-03-28",
        "issues": [
          {
            "issueKey": "gov_waste",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Ordered Treasury to stop issuing paper checks for federal disbursements and to move federal payments to electronic methods, citing fraud, theft, and processing costs.",
            "rationale": "Section 1 cites costs, fraud, lost payments, and theft from paper payments. Section 3 directs Treasury to cease issuing paper checks effective September 30, 2025, with exceptions."
          },
          {
            "issueKey": "cut_spending",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Aimed to reduce costs, noting paper payment infrastructure cost over 657 million dollars in fiscal year 2024.",
            "rationale": "Section 1 says maintaining infrastructure for digitizing paper records cost over 657 million dollars in Fiscal Year 2024. Section 2 lists reducing costs as policy."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-28",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14247 document record, 90 FR 14001",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/28/2025-05522/modernizing-payments-to-and-from-americas-bank-account",
            "note": "Signed 2025-03-25 and published 2025-03-28 at 90 FR 14001. The register's disposition record for this document reads: 'See: EO 14250, March 27, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14249",
        "executiveOrderNumber": 14249,
        "title": "Protecting America's Bank Account Against Fraud, Waste, and Abuse",
        "actedAt": "2025-03-25",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/03/28/2025-05524/protecting-americas-bank-account-against-fraud-waste-and-abuse",
        "sourceLabel": "Federal Register — Executive Order 14249, 90 FR 14011",
        "frCitation": "90 FR 14011",
        "frDocumentNumber": "2025-05524",
        "publishedAt": "2025-03-28",
        "issues": [
          {
            "issueKey": "gov_waste",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Directed Treasury to verify agency payments before disbursement to defend against fraud and improper payments, and to consolidate disbursing and financial systems.",
            "rationale": "Section 3 directs pre-certification verification of payments. Section 4 sets verification criteria. The order also promotes returning disbursing functions to Treasury."
          },
          {
            "issueKey": "audit_spending",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Required checks that payees are not deceased, that account and taxpayer numbers are valid, and that funds are available before payment.",
            "rationale": "Section 4(b) lists pre-certification criteria including valid taxpayer identification, payees not deceased, and available funds."
          },
          {
            "issueKey": "gov_transparency",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Required agencies to give Treasury the information needed to track transactions through the General Fund in greater detail.",
            "rationale": "Section 2 lists increasing transparency and accountability around federal operations and financial condition. The purpose section says the order requires agencies to provide information to track transactions."
          },
          {
            "issueKey": "privacy_rights",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 40,
            "plain": "Directed Treasury to waive Privacy Act computer-matching requirements where permissible and agencies to allow disclosure of records to Treasury for fraud prevention.",
            "rationale": "Section 3(c) directs waiver of Privacy Act matching requirements to the extent permissible. Section 3(d) directs review of system of records notices to allow disclosure to Treasury."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-03-28",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14249 document record, 90 FR 14011",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/03/28/2025-05524/protecting-americas-bank-account-against-fraud-waste-and-abuse",
            "note": "Signed 2025-03-25 and published 2025-03-28 at 90 FR 14011. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14250",
        "executiveOrderNumber": 14250,
        "title": "Addressing Risks From WilmerHale",
        "actedAt": "2025-03-27",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/03/2025-05845/addressing-risks-from-wilmerhale",
        "sourceLabel": "Federal Register — Executive Order 14250, 90 FR 14549",
        "frCitation": "90 FR 14549",
        "frDocumentNumber": "2025-05845",
        "publishedAt": "2025-04-03",
        "issues": [
          {
            "issueKey": "end_dei",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Suspended security clearances and moved to end federal contracts and benefits for WilmerHale, citing race-based targets at the firm.",
            "rationale": "Section 1 says WilmerHale discriminates based on race, including through race-based targets. Sections 2 and 3 suspend clearances and direct review of contracts."
          },
          {
            "issueKey": "justice_balance",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Cited the firm's hiring of Robert Mueller and his colleagues and said weaponization of the justice system must not be rewarded.",
            "rationale": "Section 1 describes WilmerHale welcoming Robert Mueller, Aaron Zebley, and James Quarles and calls the investigation weaponization of government."
          },
          {
            "issueKey": "election_integrity",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Cited the firm's support for efforts the order said were designed to enable noncitizens to cast ballots.",
            "rationale": "Section 1 says WilmerHale furthers the degradation of the quality of American elections, including by supporting efforts designed to enable noncitizens to cast ballots."
          },
          {
            "issueKey": "border_security",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Cited the firm's support for obstructing efforts to prevent illegal aliens from committing crimes and trafficking drugs.",
            "rationale": "Section 1 says WilmerHale backs the obstruction of efforts to prevent illegal aliens from committing horrific crimes and trafficking deadly drugs."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-03",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14250 document record, 90 FR 14549",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/03/2025-05845/addressing-risks-from-wilmerhale",
            "note": "Signed 2025-03-27 and published 2025-04-03 at 90 FR 14549. The register's disposition record for this document reads: 'See: EO 14147, January 20, 2025; EO 14230, March 6, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14251",
        "executiveOrderNumber": 14251,
        "title": "Exclusions From Federal Labor-Management Relations Programs",
        "actedAt": "2025-03-27",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/03/2025-05836/exclusions-from-federal-labor-management-relations-programs",
        "sourceLabel": "Federal Register — Executive Order 14251, 90 FR 14553",
        "frCitation": "90 FR 14553",
        "frDocumentNumber": "2025-05836",
        "publishedAt": "2025-04-03",
        "issues": [
          {
            "issueKey": "union_rights",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 85,
            "plain": "Excluded large parts of the federal government, including cabinet departments and foreign service units, from federal labor-management relations programs on national security grounds.",
            "rationale": "Section 1 determines that listed agencies have national security work and that the labor-management statutes cannot be applied consistently with national security. Sections 2 and 3 amend Executive Order 12171 to add the exclusions."
          },
          {
            "issueKey": "civil_service_control",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Removed collective bargaining coverage from listed agencies so management would not have to resolve disputes through grievances and arbitration.",
            "rationale": "Section 5 says the Transportation Secretary should not be forced to seek relief through grievances, arbitrations, or administrative proceedings where collective bargaining is incompatible with the mission."
          },
          {
            "issueKey": "strong_defense",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Included the Department of Defense and national security components among the agencies excluded from collective bargaining.",
            "rationale": "Section 2 adds the Department of Defense, with listed exceptions, to the national security exclusions."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-03",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14251 document record, 90 FR 14553",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/03/2025-05836/exclusions-from-federal-labor-management-relations-programs",
            "note": "Signed 2025-03-27 and published 2025-04-03 at 90 FR 14553. The register's disposition record for this document reads: 'Amends: EO 12171, November 19, 1979 See: EO 14343, August 28, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14252",
        "executiveOrderNumber": 14252,
        "title": "Making the District of Columbia Safe and Beautiful",
        "actedAt": "2025-03-27",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/03/2025-05837/making-the-district-of-columbia-safe-and-beautiful",
        "sourceLabel": "Federal Register — Executive Order 14252, 90 FR 14559",
        "frCitation": "90 FR 14559",
        "frDocumentNumber": "2025-05837",
        "publishedAt": "2025-04-03",
        "issues": [
          {
            "issueKey": "tough_on_crime",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Created a task force to fight crime in the District of Columbia, including stricter enforcement of public-safety laws and review of pretrial detention policies.",
            "rationale": "Section 3 establishes the D.C. Safe and Beautiful Task Force and lists enforcement tasks, including prosecutorial policies on pretrial detention and enforcement of quality of life laws."
          },
          {
            "issueKey": "back_police",
            "direction": "advances",
            "isPrimary": false,
            "weight": 65,
            "plain": "Directed assistance to the Metropolitan Police Department on recruiting, retaining, and supporting its officers.",
            "rationale": "Section 3(c)(iv) directs assistance to MPD to facilitate recruitment, retention, and capabilities of its police officers."
          },
          {
            "issueKey": "deportations",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Directed maximum enforcement of federal immigration law to apprehend and deport illegal aliens in the Washington area.",
            "rationale": "Section 3(c)(i) directs maximum enforcement of Federal immigration law and redirecting resources to apprehend and deport illegal aliens in the Washington, D.C. metropolitan area."
          },
          {
            "issueKey": "sanctuary_cities",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Directed monitoring of the District's sanctuary-city status and its compliance with federal immigration law.",
            "rationale": "Section 3(c)(ii) directs monitoring the District of Columbia's sanctuary-city status and compliance with the enforcement of Federal immigration law."
          },
          {
            "issueKey": "gun_rights",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Directed assistance to speed up and lower the cost of processing concealed carry license requests in the District.",
            "rationale": "Section 3(c)(v) directs assistance to increase the speed and lower the cost of processing concealed carry license requests in the District of Columbia."
          },
          {
            "issueKey": "bail_reform",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 45,
            "plain": "Directed review of federal prosecutorial policies on pretrial detention so people who pose a threat to public safety are detained to the maximum extent permitted by law.",
            "rationale": "Section 3(c)(vi) directs review and revision of prosecutorial policies on seeking pretrial detention."
          },
          {
            "issueKey": "homeless",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Directed the National Park Service to promptly remove homeless encampments on federal land in the District.",
            "rationale": "Section 4(c) directs a directive requiring prompt removal and cleanup of all homeless or vagrant encampments and graffiti on federal land in the District."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-03",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14252 document record, 90 FR 14559",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/03/2025-05837/making-the-district-of-columbia-safe-and-beautiful",
            "note": "Signed 2025-03-27 and published 2025-04-03 at 90 FR 14559. The register's disposition record for this document reads: 'See: EO 13933, June 26, 2020; EO 14189, January 29, 2025; EO 14339, August 25, 2025; EO 14340, August 25, 2025; EO 14434, September 29, 2026'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14253",
        "executiveOrderNumber": 14253,
        "title": "Restoring Truth and Sanity to American History",
        "actedAt": "2025-03-27",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/03/2025-05838/restoring-truth-and-sanity-to-american-history",
        "sourceLabel": "Federal Register — Executive Order 14253, 90 FR 14563",
        "frCitation": "90 FR 14563",
        "frDocumentNumber": "2025-05838",
        "publishedAt": "2025-04-03",
        "issues": [
          {
            "issueKey": "civics_education",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Directed the Smithsonian, national parks, and federal monuments to present American history as a record of achievement and progress rather than narratives the order called divisive.",
            "rationale": "Section 1 sets a policy to restore federal sites dedicated to history to monuments that remind Americans of their heritage. Section 4 directs review and reinstatement of monuments."
          },
          {
            "issueKey": "end_dei",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Directed work to remove ideology the order described as divisive and race-centered from Smithsonian museums and programs.",
            "rationale": "Section 1 criticizes a divisive, race-centered ideology. Section 2 directs the Vice President to seek to remove improper ideology from Smithsonian properties."
          },
          {
            "issueKey": "trans_athletes",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 40,
            "plain": "Directed that future Smithsonian appropriations not recognize men as women in the American Women's History Museum.",
            "rationale": "Section 2(b)(ii) says appropriations should celebrate the achievements of women and not recognize men as women in any respect in the Museum."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-03",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14253 document record, 90 FR 14563",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/03/2025-05838/restoring-truth-and-sanity-to-american-history",
            "note": "Signed 2025-03-27 and published 2025-04-03 at 90 FR 14563. The register's disposition record for this document reads: 'See: EO 14416, July 24, 2026'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14254",
        "executiveOrderNumber": 14254,
        "title": "Combating Unfair Practices in the Live Entertainment Market",
        "actedAt": "2025-03-31",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/03/2025-05906/combating-unfair-practices-in-the-live-entertainment-market",
        "sourceLabel": "Federal Register — Executive Order 14254, 90 FR 14699",
        "frCitation": "90 FR 14699",
        "frDocumentNumber": "2025-05906",
        "publishedAt": "2025-04-03",
        "issues": [
          {
            "issueKey": "cost_living",
            "direction": "advances",
            "isPrimary": true,
            "weight": 75,
            "plain": "Directed the FTC and Justice Department to enforce competition and ticket-sales laws against scalpers and bots, and to pursue price transparency in ticket purchases.",
            "rationale": "Section 2 directs enforcement of competition laws and the Better Online Ticket Sales Act, and FTC action on price transparency at all stages of the ticket-purchase process."
          },
          {
            "issueKey": "econ_corp_account",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Targeted ticket scalpers, bots, and middlemen the order said imposed fees and markups on fans.",
            "rationale": "Section 1 describes unscrupulous middlemen and scalpers using bots to resell tickets at an enormous markup."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-03",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14254 document record, 90 FR 14699",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/03/2025-05906/combating-unfair-practices-in-the-live-entertainment-market",
            "note": "Signed 2025-03-31 and published 2025-04-03 at 90 FR 14699. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14255",
        "executiveOrderNumber": 14255,
        "title": "Establishing the United States Investment Accelerator",
        "actedAt": "2025-03-31",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/03/2025-05908/establishing-the-united-states-investment-accelerator",
        "sourceLabel": "Federal Register — Executive Order 14255, 90 FR 14701",
        "frCitation": "90 FR 14701",
        "frDocumentNumber": "2025-05908",
        "publishedAt": "2025-04-03",
        "issues": [
          {
            "issueKey": "econ_growth",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Established a Commerce Department office to facilitate investments above 1 billion dollars in the United States by helping investors navigate federal processes.",
            "rationale": "Section 3 directs establishment of the United States Investment Accelerator to facilitate and accelerate investments above 1 billion dollars."
          },
          {
            "issueKey": "permitting_reform",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Cited slow and burdensome regulatory processes that delay investment, permitting, and construction.",
            "rationale": "Section 1 says regulatory processes make investment harder and that overlapping requirements delay construction. Section 3 directs the office to help investors navigate regulatory processes."
          },
          {
            "issueKey": "gov_regulation",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Directed the new office to reduce regulatory burdens where the law allows and to work with states to reduce barriers to investment.",
            "rationale": "Section 3(a) says the office shall reduce regulatory burdens where allowed by applicable law and work with states to reduce regulatory barriers."
          },
          {
            "issueKey": "chips_manufacturing",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Placed the CHIPS Program Office under the new investment office.",
            "rationale": "Section 3(b) says the Investment Accelerator shall be responsible for the CHIPS Program Office within the Department of Commerce."
          },
          {
            "issueKey": "econ_smallbiz",
            "direction": "advances",
            "isPrimary": false,
            "weight": 35,
            "plain": "Said the policy is to unleash investment from small businesses to the largest companies.",
            "rationale": "Section 2 says the policy is to unleash investment from our small businesses to the largest companies."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-03",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14255 document record, 90 FR 14701",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/03/2025-05908/establishing-the-united-states-investment-accelerator",
            "note": "Signed 2025-03-31 and published 2025-04-03 at 90 FR 14701. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14256",
        "executiveOrderNumber": 14256,
        "title": "Further Amendment to Duties Addressing the Synthetic Opioid Supply Chain in the People's Republic of China as Applied to Low-Value Imports",
        "actedAt": "2025-04-02",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/07/2025-06027/further-amendment-to-duties-addressing-the-synthetic-opioid-supply-chain-in-the-peoples-republic-of",
        "sourceLabel": "Federal Register — Executive Order 14256, 90 FR 14899",
        "frCitation": "90 FR 14899",
        "frDocumentNumber": "2025-06027",
        "publishedAt": "2025-04-07",
        "issues": [
          {
            "issueKey": "tariffs_china",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Ended duty-free treatment for low-value imports from China and Hong Kong and set duties on postal shipments, either 30 percent of value or a per-item charge.",
            "rationale": "Section 1 ends duty-free de minimis treatment for products of the PRC and Hong Kong. Section 2(c) sets an ad valorem duty of 30 percent or a specific duty per postal item."
          },
          {
            "issueKey": "immig_fentanyl",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Tied the end of duty-free low-value treatment to deceptive shipments that the order said play a role in the synthetic opioid crisis.",
            "rationale": "Section 1 says shippers based in the PRC hide illicit substances and that these exports play a significant role in the synthetic opioid crisis."
          },
          {
            "issueKey": "china_policy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Applied the low-value import duties to products of the People's Republic of China and Hong Kong.",
            "rationale": "Section 1 applies the change to products of the PRC, which include products of Hong Kong."
          },
          {
            "issueKey": "tariffs_authority",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 55,
            "plain": "Set the duties on low-value Chinese imports by executive order under emergency economic powers.",
            "rationale": "The order cites the International Emergency Economic Powers Act and sets duty rates on low-value products of the PRC."
          },
          {
            "issueKey": "tariffs_prices",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 50,
            "plain": "Placed new duties on low-value shipments from China that had entered duty-free.",
            "rationale": "Section 2 imposes duties on shipments valued at or under 800 dollars that would otherwise qualify for the de minimis exemption."
          },
          {
            "issueKey": "cost_living",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 40,
            "plain": "Added duties to low-value consumer shipments from China, and ordered a report on the impact on consumers.",
            "rationale": "Section 5 directs a report on the impact of the order on American industries, consumers, and supply chains."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-07",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14256 document record, 90 FR 14899",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/07/2025-06027/further-amendment-to-duties-addressing-the-synthetic-opioid-supply-chain-in-the-peoples-republic-of",
            "note": "Signed 2025-04-02 and published 2025-04-07 at 90 FR 14899. The register's disposition record for this document reads: 'See: EO 14195, February 1, 2025; EO 14200, February 5, 2025; EO 14228, March 3, 2025; EO 14257, April 2, 2025; EO 14259, April 8, 2025 Superseded by: EO 14324, July 30, 2025 (in part)'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          },
          {
            "status": "superseded",
            "effectiveAt": "2025-08-29",
            "authority": "President of the United States, by later executive order",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14324, Suspending Duty-Free De Minimis Treatment for All Countries, 90 FR 37775",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/08/05/2025-14897/suspending-duty-free-de-minimis-treatment-for-all-countries",
            "note": "The register's disposition record for this document reads: 'Superseded by: EO 14324, July 30, 2025 (in part)'. Executive Order 14324, signed July 30, 2025 and published August 5, 2025, provides that its provisions \"supersede section 2 of Executive Order 14256, as amended,\" for goods entered for consumption on or after August 29, 2025, replacing the China-specific low-value duty rules with a suspension of duty-free de minimis treatment for all countries. The supersession is partial, so this row records the replacement of the section 2 duty rules and not the end of the whole order. Read from Executive Order 14324 itself; this is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14258",
        "executiveOrderNumber": 14258,
        "title": "Extending the TikTok Enforcement Delay",
        "actedAt": "2025-04-04",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/09/2025-06162/extending-the-tiktok-enforcement-delay",
        "sourceLabel": "Federal Register — Executive Order 14258, 90 FR 15209",
        "frCitation": "90 FR 15209",
        "frDocumentNumber": "2025-06162",
        "publishedAt": "2025-04-09",
        "issues": [
          {
            "issueKey": "tiktok_ban",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 85,
            "plain": "Extended the delay in enforcing the foreign-adversary applications law against TikTok until June 19, 2025, and barred penalties for earlier noncompliance.",
            "rationale": "Section 1(a) extends the enforcement delay until June 19, 2025, and directs the Justice Department not to enforce the Act during that period."
          },
          {
            "issueKey": "china_policy",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 50,
            "plain": "Continued the pause on enforcement of the law aimed at TikTok while a resolution was pursued.",
            "rationale": "Section 1 continues the non-enforcement of the Protecting Americans from Foreign Adversary Controlled Applications Act."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-09",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14258 document record, 90 FR 15209",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/09/2025-06162/extending-the-tiktok-enforcement-delay",
            "note": "Signed 2025-04-04 and published 2025-04-09 at 90 FR 15209. The register's disposition record for this document reads: 'See: EO 14166, January 20, 2025; EO 14310, June 19, 2025; EO 14352, September 25, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14259",
        "executiveOrderNumber": 14259,
        "title": "Amendment to Reciprocal Tariffs and Updated Duties as Applied to Low-Value Imports From the People's Republic of China",
        "actedAt": "2025-04-08",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/14/2025-06378/amendment-to-reciprocal-tariffs-and-updated-duties-as-applied-to-low-value-imports-from-the-peoples",
        "sourceLabel": "Federal Register — Executive Order 14259, 90 FR 15509",
        "frCitation": "90 FR 15509",
        "frDocumentNumber": "2025-06378",
        "publishedAt": "2025-04-14",
        "issues": [
          {
            "issueKey": "tariffs_china",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Raised the reciprocal duty on imports from China from 34 percent to 84 percent after China announced retaliation, and raised duties on low-value Chinese shipments.",
            "rationale": "Section 2 replaces 34 percent with 84 percent for China. Section 3 raises the low-value ad valorem duty from 30 percent to 90 percent and raises the per-item postal duties."
          },
          {
            "issueKey": "china_policy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Responded to China's announced tariff on United States goods by increasing duties on Chinese imports.",
            "rationale": "Section 1 says the PRC announced a 34 percent tariff on goods originating from the United States, and the order modifies duties in response."
          },
          {
            "issueKey": "tariffs_authority",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 55,
            "plain": "Raised the China duty rates by executive order under emergency economic powers.",
            "rationale": "The order cites the International Emergency Economic Powers Act and modifies the Harmonized Tariff Schedule."
          },
          {
            "issueKey": "tariffs_prices",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 50,
            "plain": "Increased duties on Chinese goods, including low-value shipments.",
            "rationale": "Sections 2 and 3 increase ad valorem and per-item duties on products of China."
          },
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Used higher duties as the response to retaliation against the reciprocal tariff program.",
            "rationale": "Section 1 says the modification is necessary to address the threat to national security and the economy."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-14",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14259 document record, 90 FR 15509",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/14/2025-06378/amendment-to-reciprocal-tariffs-and-updated-duties-as-applied-to-low-value-imports-from-the-peoples",
            "note": "Signed 2025-04-08 and published 2025-04-14 at 90 FR 15509. The register's disposition record for this document reads: 'See: EO 14256, April 2, 2025; EO 14257, April 2, 2025; EO 14298, May 12, 2025; EO 14334, August 11, 2025; Notice of March 24, 2026 (91 FR 15517)'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14262",
        "executiveOrderNumber": 14262,
        "title": "Strengthening the Reliability and Security of the United States Electric Grid",
        "actedAt": "2025-04-08",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/14/2025-06381/strengthening-the-reliability-and-security-of-the-united-states-electric-grid",
        "sourceLabel": "Federal Register — Executive Order 14262, 90 FR 15521",
        "frCitation": "90 FR 15521",
        "frDocumentNumber": "2025-06381",
        "publishedAt": "2025-04-14",
        "issues": [
          {
            "issueKey": "grid_reliability",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Directed faster emergency orders to keep generation running during grid stress, a method to measure reserve margins, and steps to retain generation critical to reliability.",
            "rationale": "Section 3(a) directs expedited processes for orders under the Federal Power Act during grid emergencies. Section 3(b) requires a reserve margin methodology. Section 3(c) directs a protocol to retain critical generation."
          },
          {
            "issueKey": "energy_production",
            "direction": "advances",
            "isPrimary": false,
            "weight": 65,
            "plain": "Set a policy that the grid use all available power generation resources, particularly secure fuel supplies capable of extended operations.",
            "rationale": "Section 2 says the electric grid must utilize all available power generation resources, particularly secure, redundant fuel supplies capable of extended operations."
          },
          {
            "issueKey": "datacenter_power",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Cited rising electricity demand from artificial intelligence data centers and domestic manufacturing as strain on the grid.",
            "rationale": "Section 1 says electricity demand is rising due to artificial intelligence data centers and domestic manufacturing."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-14",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14262 document record, 90 FR 15521",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/14/2025-06381/strengthening-the-reliability-and-security-of-the-united-states-electric-grid",
            "note": "Signed 2025-04-08 and published 2025-04-14 at 90 FR 15521. The register's disposition record for this document reads: 'See: EO 14156, January 20, 2025; EO 14386, February 11, 2026'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14263",
        "executiveOrderNumber": 14263,
        "title": "Addressing Risks From Susman Godfrey",
        "actedAt": "2025-04-09",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/15/2025-06458/addressing-risks-from-susman-godfrey",
        "sourceLabel": "Federal Register — Executive Order 14263, 90 FR 15615",
        "frCitation": "90 FR 15615",
        "frDocumentNumber": "2025-06458",
        "publishedAt": "2025-04-15",
        "issues": [
          {
            "issueKey": "end_dei",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Suspended security clearances and moved to end federal contracts and benefits for Susman Godfrey, citing a program limited to students of color and race discrimination.",
            "rationale": "Section 1 says Susman administers a program offering awards and opportunities only to students of color. Sections 2 and 3 suspend clearances and direct review of contracts."
          },
          {
            "issueKey": "election_integrity",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Cited the firm's efforts that the order said degrade the quality of American elections.",
            "rationale": "Section 1 says Susman spearheads efforts to weaponize the legal system and degrade the quality of American elections."
          },
          {
            "issueKey": "justice_balance",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Tied agency funding decisions to ending weaponization of the federal government.",
            "rationale": "Section 3(b) cites Executive Order 14147, Ending the Weaponization of the Federal Government."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-15",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14263 document record, 90 FR 15615",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/15/2025-06458/addressing-risks-from-susman-godfrey",
            "note": "Signed 2025-04-09 and published 2025-04-15 at 90 FR 15615. The register's disposition record for this document reads: 'See: EO 14147, January 20, 2025; EO 14230, March 6, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14264",
        "executiveOrderNumber": 14264,
        "title": "Maintaining Acceptable Water Pressure in Showerheads",
        "actedAt": "2025-04-09",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/15/2025-06459/maintaining-acceptable-water-pressure-in-showerheads",
        "sourceLabel": "Federal Register — Executive Order 14264, 90 FR 15619",
        "frCitation": "90 FR 15619",
        "frDocumentNumber": "2025-06459",
        "publishedAt": "2025-04-15",
        "issues": [
          {
            "issueKey": "gov_regulation",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Directed the Energy Secretary to rescind the 2021 rule defining showerhead, calling it an example of overregulation.",
            "rationale": "Section 1 criticizes overregulation. Section 2 directs publication of a notice rescinding the definition of showerhead."
          },
          {
            "issueKey": "building_appliance_efficiency",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 60,
            "plain": "Ordered repeal of the federal definition used in the energy conservation program for showerheads.",
            "rationale": "Section 2 directs rescission of Energy Conservation Program: Definition of Showerhead, including the definition codified in federal regulation."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-15",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14264 document record, 90 FR 15619",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/15/2025-06459/maintaining-acceptable-water-pressure-in-showerheads",
            "note": "Signed 2025-04-09 and published 2025-04-15 at 90 FR 15619. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14265",
        "executiveOrderNumber": 14265,
        "title": "Modernizing Defense Acquisitions and Spurring Innovation in the Defense Industrial Base",
        "actedAt": "2025-04-09",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/15/2025-06461/modernizing-defense-acquisitions-and-spurring-innovation-in-the-defense-industrial-base",
        "sourceLabel": "Federal Register — Executive Order 14265, 90 FR 15621",
        "frCitation": "90 FR 15621",
        "frDocumentNumber": "2025-06461",
        "publishedAt": "2025-04-15",
        "issues": [
          {
            "issueKey": "strong_defense",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Ordered a plan to speed defense acquisition, reform the acquisition workforce, and review major defense programs for delay, cost overruns, or missed performance.",
            "rationale": "Section 2 sets a policy to accelerate defense procurement. Section 3 requires an acquisition reform plan. Section 6 requires review of major defense acquisition programs."
          },
          {
            "issueKey": "gov_waste",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Directed review of major programs more than 15 percent behind schedule or over cost for possible cancellation.",
            "rationale": "Section 6(a)(i) says programs more than 15 percent behind schedule or over cost will be considered for potential cancellation."
          },
          {
            "issueKey": "gov_regulation",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Directed review of Defense Department acquisition regulations and guidance to eliminate unnecessary supplemental rules.",
            "rationale": "Section 4 directs review and revision of acquisition instructions, manuals, and regulations to eliminate unnecessary supplemental regulations."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-15",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14265 document record, 90 FR 15621",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/15/2025-06461/modernizing-defense-acquisitions-and-spurring-innovation-in-the-defense-industrial-base",
            "note": "Signed 2025-04-09 and published 2025-04-15 at 90 FR 15621. The register's disposition record for this document reads: 'See: EO 14192, January 31, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14266",
        "executiveOrderNumber": 14266,
        "title": "Modifying Reciprocal Tariff Rates To Reflect Trading Partner Retaliation and Alignment",
        "actedAt": "2025-04-09",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/15/2025-06462/modifying-reciprocal-tariff-rates-to-reflect-trading-partner-retaliation-and-alignment",
        "sourceLabel": "Federal Register — Executive Order 14266, 90 FR 15625",
        "frCitation": "90 FR 15625",
        "frDocumentNumber": "2025-06462",
        "publishedAt": "2025-04-15",
        "issues": [
          {
            "issueKey": "tariffs_china",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Raised the reciprocal duty on imports from China to 125 percent after further retaliation, and raised duties on low-value Chinese postal shipments.",
            "rationale": "Section 3(b) replaces 84 percent with 125 percent for China. Section 4 raises the low-value duty rates."
          },
          {
            "issueKey": "china_policy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 65,
            "plain": "Cited China's retaliation and industrial policies that the order said produced excess manufacturing capacity.",
            "rationale": "Section 1 cites PRC retaliation and industrial policies that produced systemic excess manufacturing capacity."
          },
          {
            "issueKey": "tariffs_authority",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 55,
            "plain": "Changed reciprocal tariff rates by executive order under emergency economic powers.",
            "rationale": "The order cites the International Emergency Economic Powers Act and modifies the Harmonized Tariff Schedule."
          },
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Suspended country-specific reciprocal rates for 90 days for trading partners that approached the United States, while applying a 10 percent rate.",
            "rationale": "Section 2 suspends country-specific rates until July 9, 2025, and applies an additional 10 percent duty to articles from those partners."
          },
          {
            "issueKey": "tariffs_prices",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 45,
            "plain": "Raised duties on Chinese goods, including low-value shipments, even as it lowered country-specific rates for other partners for 90 days.",
            "rationale": "Section 3 raises the China rate to 125 percent and section 4 raises low-value duties."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-15",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14266 document record, 90 FR 15625",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/15/2025-06462/modifying-reciprocal-tariff-rates-to-reflect-trading-partner-retaliation-and-alignment",
            "note": "Signed 2025-04-09 and published 2025-04-15 at 90 FR 15625. The register's disposition record for this document reads: 'See: EO 14257, April 2, 2025; EO 14259, April 8, 2025; EO 14298, May 12, 2025; EO 14316, July 7, 2025; EO 14334, August 11, 2025; Notice of March 24, 2026 (91 FR 15517)'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14267",
        "executiveOrderNumber": 14267,
        "title": "Reducing Anti-Competitive Regulatory Barriers",
        "actedAt": "2025-04-09",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/15/2025-06463/reducing-anti-competitive-regulatory-barriers",
        "sourceLabel": "Federal Register — Executive Order 14267, 90 FR 15629",
        "frCitation": "90 FR 15629",
        "frDocumentNumber": "2025-06463",
        "publishedAt": "2025-04-15",
        "issues": [
          {
            "issueKey": "gov_regulation",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Ordered agencies to identify regulations that limit competition or create barriers to entry and to recommend rescinding or modifying them.",
            "rationale": "Section 3 directs agency heads to review regulations and identify those that limit competition, create barriers to entry, or facilitate monopolies."
          },
          {
            "issueKey": "econ_smallbiz",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Aimed to remove regulations that exclude new market entrants and reduce competition and entrepreneurship.",
            "rationale": "Section 1 says regulations that reduce competition, entrepreneurship, and innovation should be eliminated."
          },
          {
            "issueKey": "econ_growth",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Said the review begins a process of eliminating anti-competitive regulations to revitalize the economy.",
            "rationale": "Section 1 says the order commences the process for eliminating anti-competitive regulations to revitalize the American economy."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-15",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14267 document record, 90 FR 15629",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/15/2025-06463/reducing-anti-competitive-regulatory-barriers",
            "note": "Signed 2025-04-09 and published 2025-04-15 at 90 FR 15629. The register's disposition record for this document reads: 'See: EO 12866, September 30, 1993; EO 14219, February 19, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14268",
        "executiveOrderNumber": 14268,
        "title": "Reforming Foreign Defense Sales To Improve Speed and Accountability",
        "actedAt": "2025-04-09",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/15/2025-06464/reforming-foreign-defense-sales-to-improve-speed-and-accountability",
        "sourceLabel": "Federal Register — Executive Order 14268, 90 FR 15631",
        "frCitation": "90 FR 15631",
        "frDocumentNumber": "2025-06464",
        "publishedAt": "2025-04-15",
        "issues": [
          {
            "issueKey": "strong_defense",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Directed reforms to speed foreign defense sales, name priority partners and equipment, and support the defense industrial base and allied burden-sharing.",
            "rationale": "Section 2 sets policy to improve accountability and speed in foreign defense sales. Section 3 directs lists of priority partners and end-items and review of export controls."
          },
          {
            "issueKey": "gov_regulation",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Called for reducing rules and regulations involved in foreign defense sales and transfers.",
            "rationale": "Section 2(c) says the policy is to reduce rules and regulations involved in the development, execution, and monitoring of foreign defense sales."
          },
          {
            "issueKey": "america_first_fp",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Tied faster arms transfers to strengthening allied burden-sharing so partners can meet capability targets with less sustained support from the United States.",
            "rationale": "Section 3(b)(ii)(C) directs ensuring transfers advance allied burden-sharing, including increasing allies' capacity to meet capability targets independently."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-15",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14268 document record, 90 FR 15631",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/15/2025-06464/reforming-foreign-defense-sales-to-improve-speed-and-accountability",
            "note": "Signed 2025-04-09 and published 2025-04-15 at 90 FR 15631. The register's disposition record for this document reads: 'See: EO 14383, February 6, 2026; EO 14384, February 6, 2026'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14269",
        "executiveOrderNumber": 14269,
        "title": "Restoring America's Maritime Dominance",
        "actedAt": "2025-04-09",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/15/2025-06465/restoring-americas-maritime-dominance",
        "sourceLabel": "Federal Register — Executive Order 14269, 90 FR 15635",
        "frCitation": "90 FR 15635",
        "frDocumentNumber": "2025-06465",
        "publishedAt": "2025-04-15",
        "issues": [
          {
            "issueKey": "strong_defense",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Ordered a Maritime Action Plan to rebuild shipbuilding, the maritime workforce, and the fleet of United States-flagged vessels needed in a crisis.",
            "rationale": "Section 2 sets a policy to revitalize domestic maritime industries. Section 3 requires a Maritime Action Plan. Section 17 addresses vessels that can be called upon in times of crisis."
          },
          {
            "issueKey": "china_policy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 65,
            "plain": "Cited China's portion of global shipbuilding and directed coordination on trade actions from the investigation of China's targeting of maritime and shipbuilding sectors.",
            "rationale": "Section 1 says the PRC produces about 50 percent of commercial ships globally. Section 5 addresses the Section 301 investigation of the PRC's targeting of maritime, logistics, and shipbuilding sectors."
          },
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Directed enforcement of harbor maintenance fees on cargo routed through Canada or Mexico and engagement with allies on maritime trade measures.",
            "rationale": "Section 6 directs steps to collect the Harbor Maintenance Fee and other charges. Section 7 directs engagement with allies and partners."
          },
          {
            "issueKey": "tariffs_china",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Directed consideration of tariffs on ship-to-shore cranes and cargo handling equipment tied to China.",
            "rationale": "Section 5(b) directs the Trade Representative to consider tariffs on ship-to-shore cranes of PRC origin or made by companies influenced by a PRC national, and on other cargo handling equipment."
          },
          {
            "issueKey": "econ_workers",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Directed recommendations to expand mariner training, merchant marine academies, and the maritime workforce.",
            "rationale": "Section 13 directs a report on workforce challenges and recommendations on maritime education, training, and credentialing."
          },
          {
            "issueKey": "gov_regulation",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Directed review of maritime regulations to find where agencies can deregulate and reduce unnecessary costs.",
            "rationale": "Section 20 directs review of regulations on the domestic commercial maritime fleet and port access to determine where agencies may deregulate."
          },
          {
            "issueKey": "infrastructure",
            "direction": "advances",
            "isPrimary": false,
            "weight": 35,
            "plain": "Included port infrastructure among the maritime industrial base investments to be assessed.",
            "rationale": "Section 4 includes port infrastructure among areas for investment and expansion of the Maritime Industrial Base."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-15",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14269 document record, 90 FR 15635",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/15/2025-06465/restoring-americas-maritime-dominance",
            "note": "Signed 2025-04-09 and published 2025-04-15 at 90 FR 15635. The register's disposition record for this document reads: 'See: EO 14192, January 31, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14270",
        "executiveOrderNumber": 14270,
        "title": "Zero-Based Regulatory Budgeting To Unleash American Energy",
        "actedAt": "2025-04-09",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/15/2025-06466/zero-based-regulatory-budgeting-to-unleash-american-energy",
        "sourceLabel": "Federal Register — Executive Order 14270, 90 FR 15643",
        "frCitation": "90 FR 15643",
        "frDocumentNumber": "2025-06466",
        "publishedAt": "2025-04-15",
        "issues": [
          {
            "issueKey": "gov_regulation",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Ordered energy and environmental agencies to add sunset dates to their energy regulations, so each rule expires unless the agency reviews it and extends it.",
            "rationale": "Section 1 directs covered agencies to incorporate a sunset provision into regulations governing energy production. Section 4 requires a sunset rule effective not later than September 30, 2025, with existing covered regulations expiring one year later unless extended, and new covered regulations sunsetting within five years."
          },
          {
            "issueKey": "energy_production",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Aimed the sunset requirement at rules governing energy production, saying outdated regulations had imposed severe costs on domestic energy.",
            "rationale": "Section 1 says the regulatory regime has imposed particularly severe costs on energy production and that rescinding outdated regulations can stimulate innovation. Section 3 covers Department of Energy, FERC, NRC, and Interior energy and mining offices."
          },
          {
            "issueKey": "nuclear_power",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Included Nuclear Regulatory Commission rules under the Atomic Energy Act, the Energy Reorganization Act, and the Nuclear Waste Policy Act in the sunset requirement.",
            "rationale": "Section 3(a) lists the Nuclear Regulatory Commission as a covered agency. Section 3(d) applies the order to NRC regulations issued under the Atomic Energy Act of 1954, the Energy Reorganization Act of 1974, and the Nuclear Waste Policy Act of 1982."
          },
          {
            "issueKey": "lands_energy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Covered Bureau of Land Management and Office of Surface Mining rules on mining and federal land management.",
            "rationale": "Section 3(a) lists the Office of Surface Mining Reclamation and Enforcement and the Bureau of Land Management. Section 3(e) and 3(f) cover regulations under the Surface Mining Control and Reclamation Act, the Mining Act of 1872, the Federal Land Policy and Management Act, and the Energy Policy Act of 2005."
          },
          {
            "issueKey": "offshore_drilling",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Covered offshore energy rules issued by the ocean energy and offshore safety bureaus under the Outer Continental Shelf law.",
            "rationale": "Section 3(a) lists the Bureau of Ocean Energy Management and the Bureau of Safety and Environmental Enforcement. Sections 3(g) and 3(h) apply the order to their regulations under the Outer Continental Shelf Act of 1953."
          },
          {
            "issueKey": "building_appliance_efficiency",
            "direction": "advances",
            "isPrimary": false,
            "weight": 35,
            "plain": "Included Department of Energy rules under the national appliance energy conservation law among the regulations set to sunset unless extended.",
            "rationale": "Section 3(b)(ii) applies the order to Department of Energy regulations issued pursuant to the National Appliance Energy Conservation Act of 1987."
          },
          {
            "issueKey": "doge",
            "direction": "advances",
            "isPrimary": false,
            "weight": 30,
            "plain": "Told agency heads to coordinate with their DOGE Team Leads and the Office of Management and Budget to carry out the sunset rules.",
            "rationale": "Section 5(b) says agency heads shall coordinate with their DOGE Team Leads and the Office of Management and Budget to implement this order."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-15",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14270 document record, 90 FR 15643",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/15/2025-06466/zero-based-regulatory-budgeting-to-unleash-american-energy",
            "note": "Signed 2025-04-09 and published 2025-04-15 at 90 FR 15643. The register's disposition record for this document reads: 'See: EO 14158, January 20, 2025; EO 14192, January 31, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14271",
        "executiveOrderNumber": 14271,
        "title": "Ensuring Commercial, Cost-Effective Solutions in Federal Contracts",
        "actedAt": "2025-04-15",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/18/2025-06835/ensuring-commercial-cost-effective-solutions-in-federal-contracts",
        "sourceLabel": "Federal Register — Executive Order 14271, 90 FR 16433",
        "frCitation": "90 FR 16433",
        "frDocumentNumber": "2025-06835",
        "publishedAt": "2025-04-18",
        "issues": [
          {
            "issueKey": "gov_waste",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Required agencies to buy commercially available products and services where they can, and to justify in writing any purchase of custom, government-only products.",
            "rationale": "Section 1 says procuring custom products where a commercial solution would suffice increased Government spending and caused avoidable waste. Section 2 sets the policy that agencies procure commercially available products and services to the maximum extent practicable. Section 5 requires written approval before soliciting a non-commercial product or service."
          },
          {
            "issueKey": "cut_spending",
            "direction": "advances",
            "isPrimary": false,
            "weight": 65,
            "plain": "Made cutting unnecessary spending of taxpayer dollars the stated goal, by steering federal purchases toward commercial options.",
            "rationale": "Section 1 says a major goal of the Administration is to eliminate unnecessary and imprudent expenditures of taxpayer dollars."
          },
          {
            "issueKey": "gov_regulation",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Added review and annual reporting steps so agencies follow the existing statutory preference for commercial products.",
            "rationale": "Section 4 requires review of open solicitations for non-commercial products and annual reports to OMB on compliance with the Federal Acquisition Streamlining Act."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-18",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14271 document record, 90 FR 16433",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/18/2025-06835/ensuring-commercial-cost-effective-solutions-in-federal-contracts",
            "note": "Signed 2025-04-15 and published 2025-04-18 at 90 FR 16433. The register's disposition record for this document reads: 'See: EO 14369, December 18, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14272",
        "executiveOrderNumber": 14272,
        "title": "Ensuring National Security and Economic Resilience Through Section 232 Actions on Processed Critical Minerals and Derivative Products",
        "actedAt": "2025-04-15",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/18/2025-06836/ensuring-national-security-and-economic-resilience-through-section-232-actions-on-processed-critical",
        "sourceLabel": "Federal Register — Executive Order 14272, 90 FR 16437",
        "frCitation": "90 FR 16437",
        "frDocumentNumber": "2025-06836",
        "publishedAt": "2025-04-18",
        "issues": [
          {
            "issueKey": "strong_defense",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Opened a national security investigation of imports of processed critical minerals and products made from them, citing their role in defense systems.",
            "rationale": "Section 1 says processed critical minerals are foundational to military infrastructure and defense systems such as jet engines, missile guidance, and radar. Section 3 directs the Secretary of Commerce to investigate under section 232."
          },
          {
            "issueKey": "tariffs_authority",
            "direction": "advances",
            "isPrimary": false,
            "weight": 65,
            "plain": "Directed the Commerce Secretary to consider tariffs and other import restrictions on processed critical minerals and derivative products.",
            "rationale": "Section 3(d)(i) says the Secretary shall consider the imposition of tariffs as well as other import restrictions and their appropriate levels."
          },
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Cited foreign price manipulation, overcapacity, and export restrictions as distortions of the market for processed critical minerals.",
            "rationale": "Section 1 says major foreign producers have engaged in price manipulation, overcapacity, and arbitrary export restrictions. Section 3(b)(iii) asks for analysis of those practices."
          },
          {
            "issueKey": "china_policy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Targeted dependence on a small number of foreign suppliers for processed critical minerals and rare earths, a supply chain dominated by foreign rivals.",
            "rationale": "Section 1 says the United States depends on imports from a small number of foreign suppliers and that overreliance on a small number of geographic regions amplifies risk. The investigation covers rare earth elements."
          },
          {
            "issueKey": "energy_production",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Named energy among the sectors that depend on processed critical minerals, and included uranium as a critical mineral.",
            "rationale": "Section 1 lists energy among sectors underpinned by processed critical minerals. Section 2(a) says the term critical minerals also includes uranium."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-18",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14272 document record, 90 FR 16437",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/18/2025-06836/ensuring-national-security-and-economic-resilience-through-section-232-actions-on-processed-critical",
            "note": "Signed 2025-04-15 and published 2025-04-18 at 90 FR 16437. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14274",
        "executiveOrderNumber": 14274,
        "title": "Restoring Common Sense to Federal Office Space Management",
        "actedAt": "2025-04-15",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/18/2025-06838/restoring-common-sense-to-federal-office-space-management",
        "sourceLabel": "Federal Register — Executive Order 14274, 90 FR 16445",
        "frCitation": "90 FR 16445",
        "frDocumentNumber": "2025-06838",
        "publishedAt": "2025-04-18",
        "issues": [
          {
            "issueKey": "gov_waste",
            "direction": "advances",
            "isPrimary": true,
            "weight": 75,
            "plain": "Revoked older orders that pushed federal offices into central business districts and historic properties, freeing agencies to choose lower-cost facilities.",
            "rationale": "Section 1 says the earlier orders prevented agencies from relocating to lower-cost facilities. Section 2 revokes Executive Orders 12072 and 13006 so agencies can select cost-effective facilities."
          },
          {
            "issueKey": "cut_spending",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Aimed federal office space decisions at cost-effective facilities for American taxpayers.",
            "rationale": "Section 1 says revoking the orders will free agencies to select cost-effective facilities and focus on carrying out their missions for American taxpayers."
          },
          {
            "issueKey": "gov_regulation",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Directed the General Services Administration to amend its office space regulations to match the new policy.",
            "rationale": "Section 2(c) directs the Administrator of General Services to initiate the process to amend the regulations at 41 CFR parts 102-79 and 102-83."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-18",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14274 document record, 90 FR 16445",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/18/2025-06838/restoring-common-sense-to-federal-office-space-management",
            "note": "Signed 2025-04-15 and published 2025-04-18 at 90 FR 16445. The register's disposition record for this document reads: 'Revokes: EO 12072, August 16, 1978; EO 13006, May 21, 1996'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14275",
        "executiveOrderNumber": 14275,
        "title": "Restoring Common Sense to Federal Procurement",
        "actedAt": "2025-04-15",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/18/2025-06839/restoring-common-sense-to-federal-procurement",
        "sourceLabel": "Federal Register — Executive Order 14275, 90 FR 16447",
        "frCitation": "90 FR 16447",
        "frDocumentNumber": "2025-06839",
        "publishedAt": "2025-04-18",
        "issues": [
          {
            "issueKey": "gov_regulation",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Ordered a rewrite of the Federal Acquisition Regulation so it keeps only provisions required by statute or essential to sound procurement.",
            "rationale": "Section 2 says the FAR should contain only provisions required by statute or essential to sound procurement. Section 4 directs amendments within 180 days. Section 6 calls for considering a four-year sunset for provisions not required by statute."
          },
          {
            "issueKey": "gov_waste",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Said the procurement rules had grown into an overcomplicated framework that made doing business with the government inefficient and costly.",
            "rationale": "Section 1 says the FAR has swelled to more than 2,000 pages and become an excessive and overcomplicated regulatory framework, and ties reform to prudent spending under Executive Order 14192."
          },
          {
            "issueKey": "strong_defense",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Said procurement reform should allow expansion of the national and defense industrial bases, noting the rules reach major defense weapons systems.",
            "rationale": "Section 1 says the FAR's effects reach major defense weapons systems. Section 2 says allowing expansion of the national and defense industrial bases is paramount."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-18",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14275 document record, 90 FR 16447",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/18/2025-06839/restoring-common-sense-to-federal-procurement",
            "note": "Signed 2025-04-15 and published 2025-04-18 at 90 FR 16447. The register's disposition record for this document reads: 'See: EO 14192, January 31, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14276",
        "executiveOrderNumber": 14276,
        "title": "Restoring American Seafood Competitiveness",
        "actedAt": "2025-04-17",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/22/2025-07062/restoring-american-seafood-competitiveness",
        "sourceLabel": "Federal Register — Executive Order 14276, 90 FR 16993",
        "frCitation": "90 FR 16993",
        "frDocumentNumber": "2025-07062",
        "publishedAt": "2025-04-22",
        "issues": [
          {
            "issueKey": "rural_ag",
            "direction": "advances",
            "isPrimary": true,
            "weight": 75,
            "plain": "Ordered steps to promote the harvest, marketing, and export of American seafood and to ease rules on commercial fishing, aquaculture, and fish processing.",
            "rationale": "Section 3 sets a policy to promote the productive harvest of seafood resources and unburden commercial fishermen from costly regulation. Section 4(a) directs consideration of suspending, revising, or rescinding burdensome regulations. Section 4(d) orders an America First Seafood Strategy."
          },
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": false,
            "weight": 65,
            "plain": "Directed a seafood trade strategy to address unfair foreign trade practices and a seafood trade deficit the order put at over 20 billion dollars.",
            "rationale": "Section 1 cites unfair trade practices and a seafood trade deficit of over $20 billion. Section 4(e) directs a comprehensive seafood trade strategy, and section 4(f) directs examination of trade practices including under section 301."
          },
          {
            "issueKey": "illegal_fishing",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Directed action against illegal, unreported, and unregulated fishing and tighter checks to keep illegal seafood out of United States ports.",
            "rationale": "Section 3 includes combating illegal, unreported, and unregulated fishing. Section 4(g) directs improved checks at ports to prevent IUU seafood from entering the market."
          },
          {
            "issueKey": "gov_regulation",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Called seafood one of the heavily regulated sectors and ordered review of rules that burden fishing, including recent expansions of the seafood import monitoring program.",
            "rationale": "Section 1 says seafood is one of the heavily regulated sectors. Section 4(g) directs consideration of revising or rescinding recent expansions of the Seafood Import Monitoring Program to unnecessary species."
          },
          {
            "issueKey": "food_safety",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Set eliminating unsafe seafood imports and ensuring the integrity of the seafood supply chain among the order's purposes.",
            "rationale": "Section 2 says the United States must eliminate unsafe imports and ensure the integrity of the seafood supply chain."
          },
          {
            "issueKey": "lands_preserve",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 40,
            "plain": "Directed a review of marine national monuments and recommendations on which should be opened to commercial fishing.",
            "rationale": "Section 4(h) directs the Secretary of Commerce, within 180 days, to review all existing marine national monuments and recommend any that should be opened to commercial fishing."
          },
          {
            "issueKey": "america_first",
            "direction": "advances",
            "isPrimary": false,
            "weight": 35,
            "plain": "Ordered an America First Seafood Strategy to promote domestic fishery and aquaculture products and processing.",
            "rationale": "Section 4(d) directs the Secretary of Commerce, in consultation with the Secretary of Agriculture, to develop and implement an America First Seafood Strategy."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-22",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14276 document record, 90 FR 16993",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/22/2025-07062/restoring-american-seafood-competitiveness",
            "note": "Signed 2025-04-17 and published 2025-04-22 at 90 FR 16993. The register's disposition record for this document reads: 'See: EO 13921, May 7, 2020; EO 14430, September 17, 2026'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14277",
        "executiveOrderNumber": 14277,
        "title": "Advancing Artificial Intelligence Education for American Youth",
        "actedAt": "2025-04-23",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/28/2025-07368/advancing-artificial-intelligence-education-for-american-youth",
        "sourceLabel": "Federal Register — Executive Order 14277, 90 FR 17519",
        "frCitation": "90 FR 17519",
        "frDocumentNumber": "2025-07368",
        "publishedAt": "2025-04-28",
        "issues": [
          {
            "issueKey": "tech_innovation",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Set a policy of promoting artificial intelligence literacy and created a White House task force and a presidential AI challenge for students and educators.",
            "rationale": "Section 2 sets the policy of promoting AI literacy and proficiency. Section 4 establishes the White House Task Force on Artificial Intelligence Education. Section 5 creates the Presidential Artificial Intelligence Challenge."
          },
          {
            "issueKey": "public_schools",
            "direction": "advances",
            "isPrimary": false,
            "weight": 65,
            "plain": "Directed development of online resources for teaching AI in kindergarten through twelfth grade and guidance on using education grants to improve outcomes with AI.",
            "rationale": "Section 6 directs public-private partnerships to develop K-12 AI resources and directs the Secretary of Education to issue guidance on using grant funds to improve education outcomes using AI."
          },
          {
            "issueKey": "econ_workers",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Directed growth of registered apprenticeships in AI-related occupations and use of workforce funds to build AI skills.",
            "rationale": "Section 8 directs the Secretary of Labor to prioritize Registered Apprenticeships in AI-related occupations and encourage use of workforce funds for AI skills."
          },
          {
            "issueKey": "ai_jobs_automation",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Framed AI education as preparation for a changing workforce and the next generation of American AI innovators.",
            "rationale": "Section 1 says AI education prepares students to become participants in the workforce of the future and calls for resources for lifelong learners to develop new skills for a changing workforce."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-28",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14277 document record, 90 FR 17519",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/28/2025-07368/advancing-artificial-intelligence-education-for-american-youth",
            "note": "Signed 2025-04-23 and published 2025-04-28 at 90 FR 17519. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14278",
        "executiveOrderNumber": 14278,
        "title": "Preparing Americans for High-Paying Skilled Trade Jobs of the Future",
        "actedAt": "2025-04-23",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/28/2025-07369/preparing-americans-for-high-paying-skilled-trade-jobs-of-the-future",
        "sourceLabel": "Federal Register — Executive Order 14278, 90 FR 17525",
        "frCitation": "90 FR 17525",
        "frDocumentNumber": "2025-07369",
        "publishedAt": "2025-04-28",
        "issues": [
          {
            "issueKey": "econ_workers",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Ordered a review of federal workforce development programs and a plan to reach more than one million new active registered apprentices.",
            "rationale": "Section 3 directs Labor, Commerce, and Education to review all Federal workforce development programs. Section 4 directs a plan to reach and surpass 1 million new active apprentices."
          },
          {
            "issueKey": "gov_waste",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Directed identification of workforce programs that fail to achieve their outcomes, with proposals to reform, redirect funding, or eliminate them.",
            "rationale": "Section 3(b) asks for identification of Federal workforce development and education programs that are ineffective or fail to achieve desired outcomes, each accompanied by a proposal to reform the program, redirect its funding, or eliminate it."
          },
          {
            "issueKey": "gov_transparency",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Directed agencies to publish performance outcomes, including earnings and employment data, for federally supported workforce programs.",
            "rationale": "Section 5 directs improved transparency on performance outcomes of workforce development programs and credentials, including earnings and employment data."
          },
          {
            "issueKey": "econ_growth",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Tied workforce training to reindustrialization and demand for skilled trades.",
            "rationale": "Section 1 ties the order to investments in reindustrialization and economic growth. Section 2 aligns workforce investments with reindustrialization needs and skilled trades."
          },
          {
            "issueKey": "student_debt_college_access",
            "direction": "advances",
            "isPrimary": false,
            "weight": 35,
            "plain": "Asked for alternative credentials to the four-year college degree that match employer skill needs.",
            "rationale": "Section 3(e) asks for strategies to identify alternative credentials and assessments to the 4-year college degree mapped to the skill needs of prospective employers."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-28",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14278 document record, 90 FR 17525",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/28/2025-07369/preparing-americans-for-high-paying-skilled-trade-jobs-of-the-future",
            "note": "Signed 2025-04-23 and published 2025-04-28 at 90 FR 17525. The register's disposition record for this document reads: 'See: EO 14302, May 23, 2025; EO 14413, June 22, 2026'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14279",
        "executiveOrderNumber": 14279,
        "title": "Reforming Accreditation To Strengthen Higher Education",
        "actedAt": "2025-04-23",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/28/2025-07376/reforming-accreditation-to-strengthen-higher-education",
        "sourceLabel": "Federal Register — Executive Order 14279, 90 FR 17529",
        "frCitation": "90 FR 17529",
        "frDocumentNumber": "2025-07376",
        "publishedAt": "2025-04-28",
        "issues": [
          {
            "issueKey": "end_dei",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Directed the Education Secretary to hold accreditors accountable, including by ending recognition, when they require diversity, equity, and inclusion practices the order calls unlawful discrimination.",
            "rationale": "Section 2(a) directs action against accreditors that require unlawful discrimination under the guise of diversity, equity, and inclusion initiatives. Sections 2(b) and 2(c) target DEI standards of law and medical school accreditors."
          },
          {
            "issueKey": "edu_college_cost",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Said accreditation should push colleges toward high-quality programs at a reasonable price and bar practices that inflate credentials and add costs for students.",
            "rationale": "Section 1 says colleges should focus on high-quality academic programs at a reasonable price. Section 3(a)(v) says accreditors are prohibited from practices that result in credential inflation that burdens students with additional unnecessary costs."
          },
          {
            "issueKey": "student_debt_college_access",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Cited low graduation rates and degree programs with low earnings relative to debt as failures of the accreditation system.",
            "rationale": "Section 1 cites the national six-year undergraduate graduation rate and programs with a negative return on investment that may leave students in enormous debt."
          },
          {
            "issueKey": "states_federal_power",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Directed that accreditors not use their federal role to encourage or force colleges to violate state laws.",
            "rationale": "Section 3(a)(iv) says accreditors are not using their role under Federal law to encourage or force institutions to violate State laws, unless such State laws violate the Constitution or Federal law."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-28",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14279 document record, 90 FR 17529",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/28/2025-07376/reforming-accreditation-to-strengthen-higher-education",
            "note": "Signed 2025-04-23 and published 2025-04-28 at 90 FR 17529. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14280",
        "executiveOrderNumber": 14280,
        "title": "Reinstating Commonsense School Discipline Policies",
        "actedAt": "2025-04-23",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/28/2025-07377/reinstating-commonsense-school-discipline-policies",
        "sourceLabel": "Federal Register — Executive Order 14280, 90 FR 17533",
        "frCitation": "90 FR 17533",
        "frDocumentNumber": "2025-07377",
        "publishedAt": "2025-04-28",
        "issues": [
          {
            "issueKey": "school_safety",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Ordered new federal guidance on school discipline so discipline rests on student behavior, citing findings that earlier disparity-based guidance left classrooms less safe.",
            "rationale": "Section 1 cites findings that schools ignored misconduct to avoid racial disparity in discipline numbers and that schools became less safe. Section 3(a) directs new guidance to state and local education agencies."
          },
          {
            "issueKey": "end_dei",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Rejected school discipline policies based on what the order calls discriminatory equity ideology and racial disparity measures.",
            "rationale": "Section 1 says the Federal Government will no longer tolerate discipline based on discriminatory and unlawful equity ideology. Section 3(e) directs a report on such discipline practices and model policies."
          },
          {
            "issueKey": "public_schools",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Directed model school discipline policies and coordination with governors on discipline in public education.",
            "rationale": "Section 3(c) directs coordination with Governors and State Attorneys General. Section 3(e)(iv) calls for model school discipline policies."
          },
          {
            "issueKey": "military_pay_families",
            "direction": "advances",
            "isPrimary": false,
            "weight": 30,
            "plain": "Directed a revised discipline code for schools serving children of military families.",
            "rationale": "Section 3(d) directs the Secretary of Defense to issue a revised school discipline code that protects and enhances the education of the children of America's military-service families."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-28",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14280 document record, 90 FR 17533",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/28/2025-07377/reinstating-commonsense-school-discipline-policies",
            "note": "Signed 2025-04-23 and published 2025-04-28 at 90 FR 17533. The register's disposition record for this document reads: 'See: EO 14190, January 29, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14282",
        "executiveOrderNumber": 14282,
        "title": "Transparency Regarding Foreign Influence at American Universities",
        "actedAt": "2025-04-23",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/28/2025-07379/transparency-regarding-foreign-influence-at-american-universities",
        "sourceLabel": "Federal Register — Executive Order 14282, 90 FR 17541",
        "frCitation": "90 FR 17541",
        "frDocumentNumber": "2025-07379",
        "publishedAt": "2025-04-28",
        "issues": [
          {
            "issueKey": "gov_transparency",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Ordered robust enforcement of the law requiring universities to disclose foreign gifts and contracts, including the true source and purpose of the funds.",
            "rationale": "Section 1 says section 117 of the Higher Education Act has not been robustly enforced. Section 2 directs enforcement and more specific disclosure of the true source and purpose of foreign funding, and greater public access."
          },
          {
            "issueKey": "china_policy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Aimed disclosure rules at protecting American research and students from foreign exploitation and foreign government propaganda.",
            "rationale": "Section 1 sets a policy to protect the marketplace of ideas from propaganda sponsored by foreign governments and safeguard students and research from foreign exploitation."
          },
          {
            "issueKey": "econ_corp_account",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Directed that universities failing to disclose foreign funding be held accountable and lose federal grant funds when out of compliance.",
            "rationale": "Section 2(d) directs holding accountable institutions that fail to comply. Section 3 makes certification of compliance material for receipt of Federal grant funds, which shall not be provided in cases of noncompliance."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-28",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14282 document record, 90 FR 17541",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/28/2025-07379/transparency-regarding-foreign-influence-at-american-universities",
            "note": "Signed 2025-04-23 and published 2025-04-28 at 90 FR 17541. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14283",
        "executiveOrderNumber": 14283,
        "title": "White House Initiative To Promote Excellence and Innovation at Historically Black Colleges and Universities",
        "actedAt": "2025-04-23",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/28/2025-07380/white-house-initiative-to-promote-excellence-and-innovation-at-historically-black-colleges-and",
        "sourceLabel": "Federal Register — Executive Order 14283, 90 FR 17543",
        "frCitation": "90 FR 17543",
        "frDocumentNumber": "2025-07380",
        "publishedAt": "2025-04-28",
        "issues": [
          {
            "issueKey": "student_debt_college_access",
            "direction": "advances",
            "isPrimary": true,
            "weight": 70,
            "plain": "Reestablished a White House initiative and advisory board to support historically Black colleges and universities, including college affordability and degree attainment.",
            "rationale": "Section 3 establishes the White House Initiative on HBCUs. Section 3(b)(ii)(F) lists college affordability and degree attainment among efforts to promote student success."
          },
          {
            "issueKey": "econ_workers",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Directed the initiative to expand private-sector professional development for HBCU students in technology, healthcare, manufacturing, and finance.",
            "rationale": "Section 3(b)(i)(C) calls for professional development opportunities for HBCU students to help build America's workforce in technology, healthcare, manufacturing, finance, and other high-growth industries."
          },
          {
            "issueKey": "rural_ag",
            "direction": "advances",
            "isPrimary": false,
            "weight": 35,
            "plain": "Directed the initiative to encourage states to provide required matching funds for 1890 land-grant institutions.",
            "rationale": "Section 3(b)(ii)(H) directs encouraging States to provide the required State matching funds for 1890 Land-Grant Institutions."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-28",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14283 document record, 90 FR 17543",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/28/2025-07380/white-house-initiative-to-promote-excellence-and-innovation-at-historically-black-colleges-and",
            "note": "Signed 2025-04-23 and published 2025-04-28 at 90 FR 17543. The register's disposition record for this document reads: 'Revokes: EO 14041, September 3, 2021 Continued by: EO 14354, September 29, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14284",
        "executiveOrderNumber": 14284,
        "title": "Strengthening Probationary Periods in the Federal Service",
        "actedAt": "2025-04-24",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/29/2025-07469/strengthening-probationary-periods-in-the-federal-service",
        "sourceLabel": "Federal Register — Executive Order 14284, 90 FR 17729",
        "frCitation": "90 FR 17729",
        "frDocumentNumber": "2025-07469",
        "publishedAt": "2025-04-29",
        "issues": [
          {
            "issueKey": "civil_service_control",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Created a civil service rule under which probationary federal employees are terminated at the end of probation unless the agency certifies that keeping them serves the public interest.",
            "rationale": "Section 1 says agency approval should be required before probationary employees become tenured. Section 3 adds Civil Service Rule XI, under which service terminates at the end of the probationary or trial period unless the agency certifies continuation advances the public interest."
          },
          {
            "issueKey": "federal_workforce_cuts",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Made it easier to end the employment of new federal workers during probation, saying agencies had retained underperforming employees.",
            "rationale": "Section 1 says agencies have retained and given tenure to underperforming employees and that the prior regulations deterred managers from terminating probationary employees."
          },
          {
            "issueKey": "gov_waste",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Said the public deserves a federal workforce no larger than necessary and replaced rules that burdened agencies in ending probationary employment.",
            "rationale": "Section 1 says the American people deserve a Federal workforce no larger than necessary, and that the regulations limiting action on probationary employees place undue burdens on agencies."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-29",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14284 document record, 90 FR 17729",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/29/2025-07469/strengthening-probationary-periods-in-the-federal-service",
            "note": "Signed 2025-04-24 and published 2025-04-29 at 90 FR 17729. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14285",
        "executiveOrderNumber": 14285,
        "title": "Unleashing America's Offshore Critical Minerals and Resources",
        "actedAt": "2025-04-24",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/04/29/2025-07470/unleashing-americas-offshore-critical-minerals-and-resources",
        "sourceLabel": "Federal Register — Executive Order 14285, 90 FR 17735",
        "frCitation": "90 FR 17735",
        "frDocumentNumber": "2025-07470",
        "publishedAt": "2025-04-29",
        "issues": [
          {
            "issueKey": "lands_energy",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Ordered faster permits and leases for exploring and mining seabed minerals on the outer continental shelf and in areas beyond national jurisdiction.",
            "rationale": "Section 2(a) calls for streamlined permitting. Section 3(a) directs expedited review of seabed mineral licenses and permits beyond national jurisdiction, and section 3(b) directs expedited permits and leases on the Outer Continental Shelf."
          },
          {
            "issueKey": "permitting_reform",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Directed expedited processes for seabed mineral exploration licenses, commercial recovery permits, and leases.",
            "rationale": "Section 3(a)(i) and 3(b)(i) direct expedited processes that ensure efficiency, predictability, and competitiveness for American companies."
          },
          {
            "issueKey": "china_policy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Called for partnerships to counter China's growing influence over seabed mineral resources.",
            "rationale": "Section 2(f) calls for strengthening partnerships with allies and industry to counter China's growing influence over seabed mineral resources."
          },
          {
            "issueKey": "strong_defense",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Tied seabed minerals to secure supply chains for defense and directed review of using the National Defense Stockpile for these materials.",
            "rationale": "Section 1 cites secure supply chains for defense. Section 3(d) directs a report on using the National Defense Stockpile for materials from seabed polymetallic nodules."
          },
          {
            "issueKey": "offshore_drilling",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Directed mapping of priority seabed areas and identification of private sector opportunities on the outer continental shelf.",
            "rationale": "Section 3(a)(iii) directs a plan to map priority areas of the seabed, prioritizing the United States Outer Continental Shelf. Section 3(a)(ii) asks for opportunities on the Outer Continental Shelf."
          },
          {
            "issueKey": "econ_growth",
            "direction": "advances",
            "isPrimary": false,
            "weight": 35,
            "plain": "Said seabed minerals support economic growth and reindustrialization.",
            "rationale": "Section 2(e) calls for a domestic supply chain for critical minerals from seabed resources to support economic growth, reindustrialization, and military preparedness."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-04-29",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14285 document record, 90 FR 17735",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/04/29/2025-07470/unleashing-americas-offshore-critical-minerals-and-resources",
            "note": "Signed 2025-04-24 and published 2025-04-29 at 90 FR 17735. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14286",
        "executiveOrderNumber": 14286,
        "title": "Enforcing Commonsense Rules of the Road for America's Truck Drivers",
        "actedAt": "2025-04-28",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/05/02/2025-07786/enforcing-commonsense-rules-of-the-road-for-americas-truck-drivers",
        "sourceLabel": "Federal Register — Executive Order 14286, 90 FR 18759",
        "frCitation": "90 FR 18759",
        "frDocumentNumber": "2025-07786",
        "publishedAt": "2025-05-02",
        "issues": [
          {
            "issueKey": "english_official_language",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Ordered enforcement of the English proficiency requirement for commercial truck drivers, with violations leading to the driver being placed out of service.",
            "rationale": "Section 1 cites the designation of English as the official language. Section 3 directs rescission of 2016 guidance and revised out-of-service criteria so a violation of the English language proficiency requirement places the driver out-of-service."
          },
          {
            "issueKey": "econ_workers",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Directed the Transportation Secretary to identify actions to improve the working conditions of America's truck drivers.",
            "rationale": "Section 2 includes removing needless regulatory burdens that undermine the working conditions of America's truck drivers. Section 5 directs actions to improve those working conditions."
          },
          {
            "issueKey": "border_security",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Directed review of non-domiciled commercial driver's licenses for unusual patterns and better checks of domestic and international driving credentials.",
            "rationale": "Section 4 directs review of non-domiciled commercial driver's licenses for unusual patterns or irregularities and evaluation of protocols for verifying domestic and international commercial driving credentials."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-05-02",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14286 document record, 90 FR 18759",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/05/02/2025-07786/enforcing-commonsense-rules-of-the-road-for-americas-truck-drivers",
            "note": "Signed 2025-04-28 and published 2025-05-02 at 90 FR 18759. The register's disposition record for this document reads: 'See: EO 14224, March 1, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14287",
        "executiveOrderNumber": 14287,
        "title": "Protecting American Communities From Criminal Aliens",
        "actedAt": "2025-04-28",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/05/02/2025-07789/protecting-american-communities-from-criminal-aliens",
        "sourceLabel": "Federal Register — Executive Order 14287, 90 FR 18761",
        "frCitation": "90 FR 18761",
        "frDocumentNumber": "2025-07789",
        "publishedAt": "2025-05-02",
        "issues": [
          {
            "issueKey": "sanctuary_cities",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Ordered a published list of sanctuary jurisdictions and directed agencies to identify federal funds to those jurisdictions for suspension or termination.",
            "rationale": "Section 2 directs the Attorney General and Homeland Security to publish a list of sanctuary jurisdictions. Section 3 directs identification of Federal funds to sanctuary jurisdictions for suspension or termination and pursuit of legal remedies."
          },
          {
            "issueKey": "deportations",
            "direction": "advances",
            "isPrimary": false,
            "weight": 65,
            "plain": "Directed enforcement measures against state and local officials who obstruct federal immigration enforcement.",
            "rationale": "Section 3(b) directs the Attorney General and the Secretary of Homeland Security to pursue all necessary legal remedies and enforcement measures to end violations by sanctuary jurisdictions."
          },
          {
            "issueKey": "immigrant_benefits",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Directed eligibility verification for federal public benefits received from private entities in sanctuary jurisdictions.",
            "rationale": "Section 4 directs guidance or rules to ensure appropriate eligibility verification for individuals receiving Federal public benefits from private entities in a sanctuary jurisdiction."
          },
          {
            "issueKey": "states_federal_power",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Asserted federal supremacy over immigration and directed action against state and local laws that favor people in the country illegally.",
            "rationale": "Section 1 asserts Federal supremacy with respect to immigration. Section 5 directs action to stop enforcement of State and local laws favoring aliens over American citizens, including in-state tuition laws."
          },
          {
            "issueKey": "border_security",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Framed the order as a response to illegal entry at the southern border and cartel activity there.",
            "rationale": "Section 1 cites illegal entry and the presence of international cartels and transnational criminal organizations along the southern border."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-05-02",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14287 document record, 90 FR 18761",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/05/02/2025-07789/protecting-american-communities-from-criminal-aliens",
            "note": "Signed 2025-04-28 and published 2025-05-02 at 90 FR 18761. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14289",
        "executiveOrderNumber": 14289,
        "title": "Addressing Certain Tariffs on Imported Articles",
        "actedAt": "2025-04-29",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/05/02/2025-07835/addressing-certain-tariffs-on-imported-articles",
        "sourceLabel": "Federal Register — Executive Order 14289, 90 FR 18907",
        "frCitation": "90 FR 18907",
        "frDocumentNumber": "2025-07835",
        "publishedAt": "2025-05-02",
        "issues": [
          {
            "issueKey": "tariffs_prices",
            "direction": "advances",
            "isPrimary": true,
            "weight": 75,
            "plain": "Stopped certain overlapping tariffs on autos, auto parts, and the northern and southern border duties from stacking on the same imported article, and applied the change retroactively with refunds.",
            "rationale": "Section 1 says stacked tariffs exceed what is necessary. Section 3 sets non-stacking rules. Section 5(d) applies the order retroactively to entries on or after March 4, 2025, with refunds."
          },
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Set the order in which auto, border, steel, and aluminum tariffs apply when an article is covered by more than one.",
            "rationale": "Section 3 sets which tariff applies when an article is subject to more than one listed action, while keeping steel and aluminum duties cumulative with each other."
          },
          {
            "issueKey": "tariffs_authority",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 45,
            "plain": "Changed how duties imposed under emergency economic powers and trade statutes apply, by executive order.",
            "rationale": "The order cites the International Emergency Economic Powers Act and section 232 and directs modifications to the Harmonized Tariff Schedule."
          },
          {
            "issueKey": "cost_living",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Reduced the combined duty on articles that had been subject to stacked tariffs, lowering the charge on those imports.",
            "rationale": "Section 1 says the rate of duty resulting from stacking exceeds what is necessary, and section 3 prevents those tariffs from being cumulative."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-05-02",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14289 document record, 90 FR 18907",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/05/02/2025-07835/addressing-certain-tariffs-on-imported-articles",
            "note": "Signed 2025-04-29 and published 2025-05-02 at 90 FR 18907. The register's disposition record for this document reads: 'See: Proc. 9704, March 8, 2018; Proc. 9705, March 8, 2018; Proc. 9980, January 24, 2020; EO 14193, February 1, 2025; EO 14194, February 1, 2025; EO 14197, February 3, 2025; EO 14198, February 3, 2025; Proc. 10895, February 10, 2025; Proc. 10896, February 10, 2025; EO 14226, March 2, 2025; EO 14227, March 2, 2025; March 2, 2025; EO 14231, March 6, 2025; EO 14232, March 6, 2025; Proc. 10908, March 26, 2025; EO 14324, July 30, 2025; See: EO 14325, July 31, 2025; Proc. 10976, September 29, 2025; Proc. 10984, October 17, 2025 Amended by: Proc. 10947, June 3, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14290",
        "executiveOrderNumber": 14290,
        "title": "Ending Taxpayer Subsidization of Biased Media",
        "actedAt": "2025-05-01",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/05/07/2025-08133/ending-taxpayer-subsidization-of-biased-media",
        "sourceLabel": "Federal Register — Executive Order 14290, 90 FR 19415",
        "frCitation": "90 FR 19415",
        "frDocumentNumber": "2025-08133",
        "publishedAt": "2025-05-07",
        "issues": [
          {
            "issueKey": "cut_spending",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Directed the Corporation for Public Broadcasting and all federal agencies to stop funding NPR and PBS.",
            "rationale": "Section 1 instructs the CPB Board and all agencies to cease Federal funding for NPR and PBS. Section 2 directs cancellation of direct funding and an end to indirect funding. Section 3 directs agencies to terminate funding."
          },
          {
            "issueKey": "gov_waste",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Called government funding of news media outdated and unnecessary given the range of news options available today.",
            "rationale": "Section 1 says government funding of news media is outdated and unnecessary and corrosive to the appearance of journalistic independence."
          },
          {
            "issueKey": "free_speech",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Said taxpayers should not be required to subsidize news coverage the order described as lacking fairness and balance.",
            "rationale": "Section 1 says no media outlet has a constitutional right to taxpayer subsidies and that Americans have the right to expect funded news coverage to be fair, accurate, unbiased, and nonpartisan."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-05-07",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14290 document record, 90 FR 19415",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/05/07/2025-08133/ending-taxpayer-subsidization-of-biased-media",
            "note": "Signed 2025-05-01 and published 2025-05-07 at 90 FR 19415. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14292",
        "executiveOrderNumber": 14292,
        "title": "Improving the Safety and Security of Biological Research",
        "actedAt": "2025-05-05",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/05/08/2025-08266/improving-the-safety-and-security-of-biological-research",
        "sourceLabel": "Federal Register — Executive Order 14292, 90 FR 19611",
        "frCitation": "90 FR 19611",
        "frDocumentNumber": "2025-08266",
        "publishedAt": "2025-05-08",
        "issues": [
          {
            "issueKey": "pandemic_preparedness",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Ordered an end to federal funding of dangerous gain-of-function research abroad without adequate oversight, and suspension of such federally funded research until a new oversight policy is finished.",
            "rationale": "Section 1 cites risks revealed by COVID-19. Section 3 directs ending Federal funding of dangerous gain-of-function research in countries of concern and suspending federally funded dangerous gain-of-function research. Section 4 directs a revised oversight policy."
          },
          {
            "issueKey": "china_policy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Named China among countries of concern where federally funded gain-of-function research would lose federal funding.",
            "rationale": "Section 3(a)(i) directs an end to Federal funding of dangerous gain-of-function research conducted by foreign entities in countries of concern, naming China as an example."
          },
          {
            "issueKey": "gov_transparency",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Required public reporting of dangerous gain-of-function research by institutions that receive federal funding.",
            "rationale": "Section 6 directs a reporting mechanism that provides a publicly available source of information about covered research programs and awards."
          },
          {
            "issueKey": "strong_defense",
            "direction": "advances",
            "isPrimary": false,
            "weight": 35,
            "plain": "Tied oversight of biological research to biosecurity and readiness against biological threats.",
            "rationale": "Section 2 says the Administration will balance prevention of catastrophic consequences with maintaining readiness against biological threats and driving leadership in biosecurity."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-05-08",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14292 document record, 90 FR 19611",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/05/08/2025-08266/improving-the-safety-and-security-of-biological-research",
            "note": "Signed 2025-05-05 and published 2025-05-08 at 90 FR 19611. The register's disposition record for this document reads: 'See: EO 14434, September 29, 2026'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14294",
        "executiveOrderNumber": 14294,
        "title": "Fighting Overcriminalization in Federal Regulations",
        "actedAt": "2025-05-09",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/05/14/2025-08681/fighting-overcriminalization-in-federal-regulations",
        "sourceLabel": "Federal Register — Executive Order 14294, 90 FR 20363",
        "frCitation": "90 FR 20363",
        "frDocumentNumber": "2025-08681",
        "publishedAt": "2025-05-14",
        "issues": [
          {
            "issueKey": "justice_reform",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Disfavored criminal enforcement of regulatory offenses, especially strict liability offenses, and directed agencies to publish lists of regulations that carry criminal penalties.",
            "rationale": "Section 2 says criminal enforcement of criminal regulatory offenses is disfavored and strict liability offenses are generally disfavored. Section 4 requires each agency to report and publicly post its criminal regulatory offenses and mens rea standards."
          },
          {
            "issueKey": "gov_regulation",
            "direction": "advances",
            "isPrimary": false,
            "weight": 65,
            "plain": "Said the country is overregulated and sought to keep Americans from facing criminal charges for violating regulations they had no reason to know exist.",
            "rationale": "Section 1 says the United States is drastically overregulated and states the purpose of ensuring no American is transformed into a criminal for violating a regulation they have no reason to know exists."
          },
          {
            "issueKey": "gov_transparency",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Required future rules with criminal penalties to state that fact and the mental state required for conviction.",
            "rationale": "Section 5 requires future proposed and final rules with criminal consequences to identify the offense and state a mens rea requirement."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-05-14",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14294 document record, 90 FR 20363",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/05/14/2025-08681/fighting-overcriminalization-in-federal-regulations",
            "note": "Signed 2025-05-09 and published 2025-05-14 at 90 FR 20363. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14295",
        "executiveOrderNumber": 14295,
        "title": "Increasing Efficiency at the Office of the Federal Register",
        "actedAt": "2025-05-09",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/05/14/2025-08682/increasing-efficiency-at-the-office-of-the-federal-register",
        "sourceLabel": "Federal Register — Executive Order 14295, 90 FR 20367",
        "frCitation": "90 FR 20367",
        "frDocumentNumber": "2025-08682",
        "publishedAt": "2025-05-14",
        "issues": [
          {
            "issueKey": "gov_regulation",
            "direction": "advances",
            "isPrimary": true,
            "weight": 75,
            "plain": "Directed the Office of the Federal Register to cut delays in publishing regulatory actions, citing delays that slow removal of regulations.",
            "rationale": "Section 1 says the process of removing a regulation should be simple and that publication delays inhibit the deregulatory agenda. Section 2 directs reduced publication delays."
          },
          {
            "issueKey": "gov_waste",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Directed review of Federal Register publication fees so they reflect actual costs and efficiency gains.",
            "rationale": "Section 1 cites per-column publication charges. Section 2(c) directs steps to ensure fees are based on the actual costs of publication and account for increased efficiencies."
          },
          {
            "issueKey": "doge",
            "direction": "advances",
            "isPrimary": false,
            "weight": 30,
            "plain": "Tied faster publication and lower fees to modernizing systems and cutting unnecessary bureaucracy.",
            "rationale": "Section 2(a) directs reducing publication delays, including by modernizing computer systems and eliminating unnecessary bureaucracy."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-05-14",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14295 document record, 90 FR 20367",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/05/14/2025-08682/increasing-efficiency-at-the-office-of-the-federal-register",
            "note": "Signed 2025-05-09 and published 2025-05-14 at 90 FR 20367. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14298",
        "executiveOrderNumber": 14298,
        "title": "Modifying Reciprocal Tariff Rates To Reflect Discussions With the People's Republic of China",
        "actedAt": "2025-05-12",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/05/21/2025-09297/modifying-reciprocal-tariff-rates-to-reflect-discussions-with-the-peoples-republic-of-china",
        "sourceLabel": "Federal Register — Executive Order 14298, 90 FR 21831",
        "frCitation": "90 FR 21831",
        "frDocumentNumber": "2025-09297",
        "publishedAt": "2025-05-21",
        "issues": [
          {
            "issueKey": "tariffs_china",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 80,
            "plain": "Suspended the higher reciprocal duty on imports from China for 90 days and applied a 10 percent rate instead, and lowered the duty on low-value Chinese shipments.",
            "rationale": "Section 2 suspends 24 percentage points of the China rate for 90 days and retains 10 percent. Section 3 removes the modified rates imposed by Executive Orders 14259 and 14266. Section 4 decreases the low-value duty from 120 percent to 54 percent."
          },
          {
            "issueKey": "tariffs_prices",
            "direction": "advances",
            "isPrimary": false,
            "weight": 65,
            "plain": "Lowered duties on goods from China, including low-value shipments, during the 90-day suspension.",
            "rationale": "Section 2 sets a 10 percent rate in place of the higher China rate, and section 4 lowers the duty on low-value imports."
          },
          {
            "issueKey": "china_policy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Tied the tariff reduction to discussions with China on trade reciprocity and economic and national security concerns.",
            "rationale": "Section 1 says the United States entered into discussions with the PRC and treats those discussions as a significant step toward remedying non-reciprocal trade arrangements."
          },
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Modified the reciprocal tariff schedule to reflect trade discussions with China.",
            "rationale": "Section 1 modifies the HTSUS under section 4(c) of Executive Order 14257 after discussions with the PRC."
          },
          {
            "issueKey": "tariffs_authority",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 45,
            "plain": "Changed China tariff rates by executive order under emergency economic powers.",
            "rationale": "The order cites the International Emergency Economic Powers Act and modifies the Harmonized Tariff Schedule."
          },
          {
            "issueKey": "cost_living",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Reduced duties on Chinese imports and low-value shipments that reach consumer goods.",
            "rationale": "Section 4 lowers the ad valorem duty on low-value imports from China from 120 percent to 54 percent."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-05-21",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14298 document record, 90 FR 21831",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/05/21/2025-09297/modifying-reciprocal-tariff-rates-to-reflect-discussions-with-the-peoples-republic-of-china",
            "note": "Signed 2025-05-12 and published 2025-05-21 at 90 FR 21831. The register's disposition record for this document reads: 'See: EO 14257, April 2, 2025; EO 14259, April 8, 2025; EO 14266, April 9, 2025; Memo. of April 11, 2025; EO 14316, July 7, 2025; EO 14326, July 31, 2025; EO 14334, August 11, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14299",
        "executiveOrderNumber": 14299,
        "title": "Deploying Advanced Nuclear Reactor Technologies for National Security",
        "actedAt": "2025-05-23",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/05/29/2025-09796/deploying-advanced-nuclear-reactor-technologies-for-national-security",
        "sourceLabel": "Federal Register — Executive Order 14299, 90 FR 22581",
        "frCitation": "90 FR 22581",
        "frDocumentNumber": "2025-09796",
        "publishedAt": "2025-05-29",
        "issues": [
          {
            "issueKey": "nuclear_power",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Ordered deployment of advanced nuclear reactors at military installations and Energy Department sites, including a reactor operating at a domestic military base by September 2028.",
            "rationale": "Section 2 sets a policy of rapid development and deployment of advanced nuclear technologies. Section 3 directs operation of a nuclear reactor at a domestic military base no later than September 30, 2028. Section 4 directs designation of Energy Department sites for advanced reactors."
          },
          {
            "issueKey": "strong_defense",
            "direction": "advances",
            "isPrimary": false,
            "weight": 75,
            "plain": "Tied advanced nuclear power to reliable energy for critical defense facilities and military readiness.",
            "rationale": "Section 1 says vulnerability of defense facilities to energy disruption is a strategic risk. Section 3 establishes a program of record for nuclear energy for installation and operational energy."
          },
          {
            "issueKey": "datacenter_power",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Directed designation of AI data centers at or coordinated with Energy Department facilities as critical defense facilities, and authorized reactors to power AI infrastructure.",
            "rationale": "Section 1 cites advanced computing infrastructure for AI. Section 4(a) directs designating AI data centers at Department of Energy facilities as critical defense facilities. Section 4(c) authorizes reactors for powering AI infrastructure."
          },
          {
            "issueKey": "permitting_reform",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Directed use of categorical exclusions and faster environmental reviews for advanced nuclear reactors on federal sites.",
            "rationale": "Section 7 directs consultation on categorical exclusions, emergency permitting procedures, and alternative arrangements for NEPA compliance for advanced nuclear reactors."
          },
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Directed pursuit of at least 20 new nuclear cooperation agreements so American nuclear companies can reach markets abroad.",
            "rationale": "Section 8 directs the Secretary of State to pursue at least 20 new 123 Agreements and expeditious review of export authorizations."
          },
          {
            "issueKey": "energy_production",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Directed release of high-assay low-enriched uranium for fuel and authorization of fuel recycling and fabrication.",
            "rationale": "Section 5 directs identification of uranium and plutonium for reactor fuel and release of not less than 20 metric tons of HALEU into a fuel bank."
          },
          {
            "issueKey": "grid_reliability",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Cited the need for power that cannot be disrupted by grid failures for defense and national security facilities.",
            "rationale": "Section 1 says advanced computing and mission resources demand reliable, high-density power sources that cannot be disrupted by external threats or grid failures."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-05-29",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14299 document record, 90 FR 22581",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/05/29/2025-09796/deploying-advanced-nuclear-reactor-technologies-for-national-security",
            "note": "Signed 2025-05-23 and published 2025-05-29 at 90 FR 22581. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14300",
        "executiveOrderNumber": 14300,
        "title": "Ordering the Reform of the Nuclear Regulatory Commission",
        "actedAt": "2025-05-23",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/05/29/2025-09798/ordering-the-reform-of-the-nuclear-regulatory-commission",
        "sourceLabel": "Federal Register — Executive Order 14300, 90 FR 22587",
        "frCitation": "90 FR 22587",
        "frDocumentNumber": "2025-09798",
        "publishedAt": "2025-05-29",
        "issues": [
          {
            "issueKey": "nuclear_power",
            "direction": "advances",
            "isPrimary": true,
            "weight": 90,
            "plain": "Ordered reform of the Nuclear Regulatory Commission to speed licensing of new reactors, with an 18-month deadline for new reactor decisions and a goal of expanding nuclear capacity.",
            "rationale": "Section 2 sets policies to facilitate deployment of new reactor technologies and expand nuclear capacity from approximately 100 GW to 400 GW by 2050. Section 5 directs fixed licensing deadlines, including no more than 18 months for a new reactor decision."
          },
          {
            "issueKey": "permitting_reform",
            "direction": "advances",
            "isPrimary": false,
            "weight": 70,
            "plain": "Directed fixed deadlines for NRC license decisions and an expedited pathway for reactor designs already tested by Defense or Energy.",
            "rationale": "Section 5(a) establishes fixed deadlines and fee caps. Section 5(d) establishes an expedited pathway for designs tested by DOD or DOE. Section 5(e) establishes high-volume licensing of microreactors and modular reactors."
          },
          {
            "issueKey": "gov_regulation",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Ordered a wholesale revision of NRC regulations and guidance, and reconsideration of radiation standards the order called overly risk averse.",
            "rationale": "Section 5 directs a review and wholesale revision of NRC regulations and guidance, with proposed rules within 9 months and final rules within 18 months."
          },
          {
            "issueKey": "energy_production",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Framed abundant nuclear energy, alongside domestic fossil fuel production, as a way to reduce dependence on geopolitical rivals.",
            "rationale": "Section 1 says abundant energy is a vital national and economic security interest and that nuclear energy can liberate America from dependence on geopolitical rivals."
          },
          {
            "issueKey": "grid_reliability",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Cited blackouts in Spain and Portugal to stress dispatchable power, including nuclear, over intermittent power.",
            "rationale": "Section 1 cites nationwide blackouts in Spain and Portugal and the importance of dispatchable power generation, including nuclear power, over intermittent power."
          },
          {
            "issueKey": "doge",
            "direction": "advances",
            "isPrimary": false,
            "weight": 35,
            "plain": "Directed the NRC to consult its DOGE Team on reorganization and regulatory revision.",
            "rationale": "Section 4 directs the NRC, in consultation with the NRC's DOGE Team, to reorganize. Section 5 directs the NRC, working with its DOGE Team, to revise its regulations."
          },
          {
            "issueKey": "federal_workforce_cuts",
            "direction": "advances",
            "isPrimary": false,
            "weight": 30,
            "plain": "Directed reductions in force as part of reorganizing the NRC, while allowing growth in new reactor licensing.",
            "rationale": "Section 4(a) says the NRC shall undertake reductions in force in conjunction with this reorganization, though certain functions may increase."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-05-29",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14300 document record, 90 FR 22587",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/05/29/2025-09798/ordering-the-reform-of-the-nuclear-regulatory-commission",
            "note": "Signed 2025-05-23 and published 2025-05-29 at 90 FR 22587. The register's disposition record for this document reads: 'See: EO 14154, January 20, 2025; EO 14158, January 20, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14301",
        "executiveOrderNumber": 14301,
        "title": "Reforming Nuclear Reactor Testing at the Department of Energy",
        "actedAt": "2025-05-23",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/05/29/2025-09799/reforming-nuclear-reactor-testing-at-the-department-of-energy",
        "sourceLabel": "Federal Register — Executive Order 14301, 90 FR 22591",
        "frCitation": "90 FR 22591",
        "frDocumentNumber": "2025-09799",
        "publishedAt": "2025-05-29",
        "issues": [
          {
            "issueKey": "nuclear_power",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Directed the Energy Department to speed review and testing of advanced reactors, with qualified test reactors able to operate within two years of a complete application.",
            "rationale": "Section 1 sets a policy to bring advanced nuclear technologies into domestic production. Section 4 directs expedited procedures so qualified test reactors can be safely operational within 2 years. Section 5 sets a pilot program aiming for criticality in three reactors by July 4, 2026."
          },
          {
            "issueKey": "permitting_reform",
            "direction": "advances",
            "isPrimary": false,
            "weight": 65,
            "plain": "Directed faster Energy Department environmental reviews for reactor testing, including categorical exclusions.",
            "rationale": "Section 6 directs reform of NEPA rules and use of authorities to eliminate or expedite environmental reviews, including categorical exclusions."
          },
          {
            "issueKey": "tech_innovation",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Said advanced reactors could support data centers, microchip manufacturing, desalination, and other industries.",
            "rationale": "Section 1 says advanced reactors will open new applications to support data centers, microchip manufacturing, petrochemical production, healthcare, desalination, hydrogen production, and other industries."
          },
          {
            "issueKey": "energy_production",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Cited the national energy emergency and the need for a reliable, diversified energy supply.",
            "rationale": "Section 1 cites Executive Order 14156 and says the United States needs a reliable, diversified, and affordable supply of energy."
          },
          {
            "issueKey": "datacenter_power",
            "direction": "advances",
            "isPrimary": false,
            "weight": 35,
            "plain": "Named data centers among the applications advanced reactors could support.",
            "rationale": "Section 1 lists data centers among applications advanced reactors will support."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-05-29",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14301 document record, 90 FR 22591",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/05/29/2025-09799/reforming-nuclear-reactor-testing-at-the-department-of-energy",
            "note": "Signed 2025-05-23 and published 2025-05-29 at 90 FR 22591. The register's disposition record for this document reads: 'See: EO 14154, January 20, 2025; EO 14156, January 20, 2025; EO 14299, May 23, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14303",
        "executiveOrderNumber": 14303,
        "title": "Restoring Gold Standard Science",
        "actedAt": "2025-05-23",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/05/29/2025-09802/restoring-gold-standard-science",
        "sourceLabel": "Federal Register — Executive Order 14303, 90 FR 22601",
        "frCitation": "90 FR 22601",
        "frDocumentNumber": "2025-09802",
        "publishedAt": "2025-05-29",
        "issues": [
          {
            "issueKey": "gov_transparency",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Ordered agencies to make public the data, models, and analyses behind influential scientific information, and to disclose uncertainty and assumptions.",
            "rationale": "Section 4(b) directs agencies to make publicly available the data, analyses, conclusions, and models associated with influential scientific information. Sections 4(c) and 4(g) require acknowledging uncertainty and material assumptions."
          },
          {
            "issueKey": "gov_regulation",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Directed agencies to update scientific integrity policies and use a weight-of-evidence approach, and discouraged reliance on highly unlikely worst-case scenarios unless required by law.",
            "rationale": "Section 3 directs updated scientific integrity policies implementing Gold Standard Science. Section 4(e) says highly unlikely and overly precautionary assumptions should be relied upon only where required by law. Section 4(f) requires a weight of scientific evidence approach."
          },
          {
            "issueKey": "end_dei",
            "direction": "advances",
            "isPrimary": false,
            "weight": 35,
            "plain": "Criticized the prior administration for encouraging agencies to incorporate diversity, equity, and inclusion considerations into science planning and communication.",
            "rationale": "Section 1 says actions taken by the prior Administration politicized science by encouraging agencies to incorporate diversity, equity, and inclusion considerations into science planning, execution, and communication."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-05-29",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14303 document record, 90 FR 22601",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/05/29/2025-09802/restoring-gold-standard-science",
            "note": "Signed 2025-05-23 and published 2025-05-29 at 90 FR 22601. The register's disposition record for this document reads: 'See: EO 14154, January 20, 2025; Memo. of January 27, 2021'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14304",
        "executiveOrderNumber": 14304,
        "title": "Leading the World in Supersonic Flight",
        "actedAt": "2025-06-06",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/06/11/2025-10800/leading-the-world-in-supersonic-flight",
        "sourceLabel": "Federal Register — Executive Order 14304, 90 FR 24717",
        "frCitation": "90 FR 24717",
        "frDocumentNumber": "2025-10800",
        "publishedAt": "2025-06-11",
        "issues": [
          {
            "issueKey": "gov_regulation",
            "direction": "advances",
            "isPrimary": true,
            "weight": 75,
            "plain": "Directed the FAA to repeal the ban on supersonic flight over land and replace it with a noise-based standard.",
            "rationale": "Section 1 says outdated regulations have grounded supersonic flight over land. Section 2 directs repeal of the prohibition in 14 CFR 91.817 within 180 days and a noise certification standard."
          },
          {
            "issueKey": "tech_innovation",
            "direction": "advances",
            "isPrimary": false,
            "weight": 65,
            "plain": "Ordered coordinated research and development to support commercial supersonic aircraft.",
            "rationale": "Section 3 directs the Office of Science and Technology Policy to coordinate supersonic research and development through the National Science and Technology Council."
          },
          {
            "issueKey": "econ_growth",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Said lifting the supersonic ban would support American aerospace competitiveness.",
            "rationale": "Section 1 says restrictive regulations weakened global competitiveness and begins an effort to reestablish the United States as the leader in high-speed aviation."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-06-11",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14304 document record, 90 FR 24717",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/06/11/2025-10800/leading-the-world-in-supersonic-flight",
            "note": "Signed 2025-06-06 and published 2025-06-11 at 90 FR 24717. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14305",
        "executiveOrderNumber": 14305,
        "title": "Restoring American Airspace Sovereignty",
        "actedAt": "2025-06-06",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/06/11/2025-10803/restoring-american-airspace-sovereignty",
        "sourceLabel": "Federal Register — Executive Order 14305, 90 FR 24719",
        "frCitation": "90 FR 24719",
        "frDocumentNumber": "2025-10803",
        "publishedAt": "2025-06-11",
        "issues": [
          {
            "issueKey": "strong_defense",
            "direction": "advances",
            "isPrimary": true,
            "weight": 75,
            "plain": "Ordered steps to protect airspace, critical infrastructure, and military installations from unlawful drone flights, including detection and counter-drone capacity.",
            "rationale": "Section 1 cites drone incursions over critical infrastructure and military bases. Section 3 sets a policy of protecting military and sensitive installations. Sections 7 and 9 address detection and counter-UAS capacity."
          },
          {
            "issueKey": "border_security",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Cited cartel use of drones to smuggle fentanyl across borders and directed review of designating land borders as covered facilities for counter-drone authority.",
            "rationale": "Section 1 says drug cartels use UAS to smuggle fentanyl across our borders. Section 8 directs a recommendation on whether the northern and southern land borders should be designated as covered facilities."
          },
          {
            "issueKey": "immig_fentanyl",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Cited drone smuggling of fentanyl as a threat the order addresses.",
            "rationale": "Section 1 says drug cartels use UAS to smuggle fentanyl across our borders."
          },
          {
            "issueKey": "tough_on_crime",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Directed full enforcement of civil and criminal laws against drone operators who endanger the public or violate airspace restrictions.",
            "rationale": "Section 6 directs the Attorney General to ensure full enforcement of applicable civil and criminal laws when drone operators endanger the public or violate airspace restrictions, and to propose revised criminal penalties."
          },
          {
            "issueKey": "back_police",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Directed that grant programs allow state, local, tribal, and territorial agencies to buy drone detection equipment.",
            "rationale": "Section 6(c) directs that grant programs permit eligible State, local, tribal, and territorial agencies to receive grants to purchase equipment for detection, tracking, or identification of drones."
          },
          {
            "issueKey": "privacy_rights",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 35,
            "plain": "Directed automated real-time access to identifying information tied to drone remote identification signals for enforcement agencies, with privacy safeguards.",
            "rationale": "Section 7(c) directs the FAA to provide automated real-time access to personal identifying information associated with UAS remote identification signals to agencies, with appropriate privacy safeguards."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-06-11",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14305 document record, 90 FR 24719",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/06/11/2025-10803/restoring-american-airspace-sovereignty",
            "note": "Signed 2025-06-06 and published 2025-06-11 at 90 FR 24719. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14306",
        "executiveOrderNumber": 14306,
        "title": "Sustaining Select Efforts To Strengthen the Nation's Cybersecurity and Amending Executive Order 13694 and Executive Order 14144",
        "actedAt": "2025-06-06",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/06/11/2025-10804/sustaining-select-efforts-to-strengthen-the-nations-cybersecurity-and-amending-executive-order-13694",
        "sourceLabel": "Federal Register — Executive Order 14306, 90 FR 24723",
        "frCitation": "90 FR 24723",
        "frDocumentNumber": "2025-10804",
        "publishedAt": "2025-06-11",
        "issues": [
          {
            "issueKey": "cybersecurity",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Amended earlier cybersecurity orders while keeping efforts on secure software, post-quantum cryptography, and AI in cyber defense.",
            "rationale": "Section 2 rewrites the policy of Executive Order 14144 to focus on defending digital infrastructure, and directs NIST guidance on secure software development, post-quantum cryptography product lists, and TLS 1.3 requirements."
          },
          {
            "issueKey": "china_policy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Named China as the leading and persistent cyber threat to government, private sector, and critical infrastructure networks.",
            "rationale": "Section 2(a) names the People's Republic of China as the leading and persistent cyber threat to United States Government, private sector, and critical infrastructure networks, alongside threats from Russia, Iran, and North Korea."
          },
          {
            "issueKey": "tech_innovation",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Directed agencies to use artificial intelligence in cyber defense and to manage vulnerabilities in AI software.",
            "rationale": "Section 2(e) says AI has the potential to transform cyber defense and directs access to cyber defense datasets and management of AI software vulnerabilities."
          },
          {
            "issueKey": "privacy_rights",
            "direction": "advances",
            "isPrimary": false,
            "weight": 30,
            "plain": "Narrowed a cyber sanctions authority so it applies to foreign persons rather than any person.",
            "rationale": "Section 3 amends Executive Order 13694 by replacing any person with any foreign person in two subsections."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-06-11",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14306 document record, 90 FR 24723",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/06/11/2025-10804/sustaining-select-efforts-to-strengthen-the-nations-cybersecurity-and-amending-executive-order-13694",
            "note": "Signed 2025-06-06 and published 2025-06-11 at 90 FR 24723. The register's disposition record for this document reads: 'Amends: EO 13694, April 1, 2015; EO 14144, January 16, 2025 See: EO 13757, December 28, 2016; EO 13984, January 19, 2021; Notice of March 24, 2026 (91 FR 15511)'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14307",
        "executiveOrderNumber": 14307,
        "title": "Unleashing American Drone Dominance",
        "actedAt": "2025-06-06",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/06/11/2025-10814/unleashing-american-drone-dominance",
        "sourceLabel": "Federal Register — Executive Order 14307, 90 FR 24727",
        "frCitation": "90 FR 24727",
        "frDocumentNumber": "2025-10814",
        "publishedAt": "2025-06-11",
        "issues": [
          {
            "issueKey": "tech_innovation",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Ordered faster rules for routine drone flights beyond visual line of sight and a pilot program for electric vertical takeoff aircraft.",
            "rationale": "Section 3 sets a policy of accelerating integration of UAS into the national airspace. Section 4 directs a proposed rule enabling routine BVLOS operations. Section 6 establishes the eVTOL Integration Pilot Program."
          },
          {
            "issueKey": "gov_regulation",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Directed use of AI tools to speed drone waiver reviews and identification of regulatory barriers to advanced drone operations.",
            "rationale": "Section 4(b) directs identification of regulatory barriers to BVLOS implementation. Section 4(c) directs AI tools to expedite review of UAS waiver applications."
          },
          {
            "issueKey": "strong_defense",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Directed the Defense Department to prioritize American-made drones that meet supply-chain rules and to expand drone training access.",
            "rationale": "Section 9 directs prioritization of drones compliant with section 848 and made by United States companies, and streamlined approvals for UAS training airspace."
          },
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Directed review of export controls to speed export of American-made civil drones.",
            "rationale": "Section 8 directs review and amendment of export control regulations to enable export of American-made civil unmanned aircraft systems."
          },
          {
            "issueKey": "china_policy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Directed a covered foreign entity list and Commerce action to secure the drone supply chain against foreign control.",
            "rationale": "Section 7 directs publication of a Covered Foreign Entity List and Commerce actions to secure the drone supply chain against foreign control or exploitation."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-06-11",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14307 document record, 90 FR 24727",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/06/11/2025-10814/unleashing-american-drone-dominance",
            "note": "Signed 2025-06-06 and published 2025-06-11 at 90 FR 24727. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14308",
        "executiveOrderNumber": 14308,
        "title": "Empowering Commonsense Wildfire Prevention and Response",
        "actedAt": "2025-06-12",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/06/18/2025-11358/empowering-commonsense-wildfire-prevention-and-response",
        "sourceLabel": "Federal Register — Executive Order 14308, 90 FR 26175",
        "frCitation": "90 FR 26175",
        "frDocumentNumber": "2025-11358",
        "publishedAt": "2025-06-18",
        "issues": [
          {
            "issueKey": "disaster_resilience",
            "direction": "advances",
            "isPrimary": true,
            "weight": 85,
            "plain": "Ordered consolidation of federal wildland fire programs and steps to improve wildfire prevention, mitigation, and response.",
            "rationale": "Section 1 cites the January 2025 Los Angeles wildfires. Section 2 directs consolidation of Interior and Agriculture wildland fire programs. Section 3 directs partnerships and a technology roadmap for wildfire response."
          },
          {
            "issueKey": "states_federal_power",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Directed incentives and partnerships that empower state, local, tribal, and community land management to reduce wildfire risk.",
            "rationale": "Section 3(a) directs partnerships and measures that empower Federal, State, local, tribal, and community-driven land management and incentivize prevention at the State and local levels."
          },
          {
            "issueKey": "gov_regulation",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Directed agencies to consider revising rules that impede prescribed fires, fire retardant, and wildfire prevention or response.",
            "rationale": "Section 4 directs consideration of modifying rules that impede prescribed fires and fire retardant. Section 5(b) directs identification of rules that impede wildfire prevention, detection, or response."
          },
          {
            "issueKey": "lands_energy",
            "direction": "advances",
            "isPrimary": false,
            "weight": 35,
            "plain": "Directed consideration of using woody biomass and forest products to reduce fuel loads, and vegetation management along transmission lines.",
            "rationale": "Section 4(c) directs consideration of innovative uses of woody biomass and forest products to reduce fuel loads. Section 4(d) includes vegetation management and removal of forest-hazardous fuels along transmission lines."
          },
          {
            "issueKey": "tech_innovation",
            "direction": "advances",
            "isPrimary": false,
            "weight": 35,
            "plain": "Directed a technology roadmap using artificial intelligence, data sharing, and modeling for wildfire response, and release of historical satellite data.",
            "rationale": "Section 3(b)(i) directs a technology roadmap including artificial intelligence, data sharing, and modeling. Section 5(a) directs declassification of historical satellite datasets."
          },
          {
            "issueKey": "tribal_consultation",
            "direction": "advances",
            "isPrimary": false,
            "weight": 30,
            "plain": "Included tribal governments among partners in land management that reduces wildfire risk.",
            "rationale": "Section 3(a)(i) includes tribal and community-driven land management among partnerships to expand."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-06-18",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14308 document record, 90 FR 26175",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/06/18/2025-11358/empowering-commonsense-wildfire-prevention-and-response",
            "note": "Signed 2025-06-12 and published 2025-06-18 at 90 FR 26175. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14309",
        "executiveOrderNumber": 14309,
        "title": "Implementing the General Terms of the United States of America-United Kingdom Economic Prosperity Deal",
        "actedAt": "2025-06-16",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/06/23/2025-11473/implementing-the-general-terms-of-the-united-states-of-america-united-kingdom-economic-prosperity",
        "sourceLabel": "Federal Register — Executive Order 14309, 90 FR 26419",
        "frCitation": "90 FR 26419",
        "frDocumentNumber": "2025-11473",
        "publishedAt": "2025-06-23",
        "issues": [
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": true,
            "weight": 80,
            "plain": "Implemented terms of the United States and United Kingdom trade deal, including lower auto tariffs within a quota and tariff-free treatment for certain aerospace products.",
            "rationale": "Section 1 describes the General Terms of the Economic Prosperity Deal. Section 2 establishes a quota of 100,000 UK automobiles at a combined 10 percent tariff. Section 3 removes listed tariffs on UK civil aircraft products."
          },
          {
            "issueKey": "tariffs_prices",
            "direction": "advances",
            "isPrimary": false,
            "weight": 60,
            "plain": "Lowered tariffs on British automobiles within the quota, on certain auto parts, and on certain aerospace products.",
            "rationale": "Section 2 reduces the tariff on UK automobiles within the quota from 25 percent to a combined 10 percent, and sets a 10 percent tariff on specified UK auto parts. Section 3 ends listed tariffs on covered aerospace products."
          },
          {
            "issueKey": "rural_ag",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Cited increased British market access for American beef, ethanol, and other agricultural exports under the deal.",
            "rationale": "Section 1 says the deal includes billions of dollars of increased market access for American exports, especially for beef, ethanol, and certain other American agricultural exports."
          },
          {
            "issueKey": "tariffs_authority",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 40,
            "plain": "Set the reduced tariff rates and quotas by executive order under emergency economic powers and section 232.",
            "rationale": "The order cites the International Emergency Economic Powers Act and section 232 and directs modifications to the Harmonized Tariff Schedule."
          },
          {
            "issueKey": "strong_defense",
            "direction": "advances",
            "isPrimary": false,
            "weight": 35,
            "plain": "Tied the deal to national security supply chains for steel, aluminum, and aerospace manufacturing.",
            "rationale": "Section 1 cites United Kingdom commitments on security of steel and aluminum supply chains and tariff-free bilateral trade in certain aerospace products."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-06-23",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14309 document record, 90 FR 26419",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/06/23/2025-11473/implementing-the-general-terms-of-the-united-states-of-america-united-kingdom-economic-prosperity",
            "note": "Signed 2025-06-16 and published 2025-06-23 at 90 FR 26419. The register's disposition record for this document reads: 'See: Proc. 9704, March 8, 2018; Proc. 9705, March 8, 2018; Proc. 9888, May 17, 2019; Proc. 10908, March 26, 2025; EO 14257, April 2, 2025; Notice of March 24, 2026 (91 FR 15517)'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14310",
        "executiveOrderNumber": 14310,
        "title": "Further Extending the TikTok Enforcement Delay",
        "actedAt": "2025-06-19",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/06/24/2025-11682/further-extending-the-tiktok-enforcement-delay",
        "sourceLabel": "Federal Register — Executive Order 14310, 90 FR 26913",
        "frCitation": "90 FR 26913",
        "frDocumentNumber": "2025-11682",
        "publishedAt": "2025-06-24",
        "issues": [
          {
            "issueKey": "tiktok_ban",
            "direction": "opposes",
            "isPrimary": true,
            "weight": 85,
            "plain": "Extended the delay in enforcing the foreign-adversary applications law against TikTok until September 17, 2025, and barred penalties for earlier noncompliance.",
            "rationale": "Section 1 further extends the enforcement delay until September 17, 2025, and directs the Department of Justice to take no action to enforce the Act or impose penalties for noncompliance during that period or earlier periods."
          },
          {
            "issueKey": "china_policy",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 50,
            "plain": "Continued the pause on enforcement of the law aimed at TikTok, whose parent company is based in China.",
            "rationale": "Section 1 continues the delay in enforcing the Protecting Americans from Foreign Adversary Controlled Applications Act."
          },
          {
            "issueKey": "checks_balances",
            "direction": "advances",
            "isPrimary": false,
            "weight": 35,
            "plain": "Directed the Attorney General to defend the executive branch's exclusive authority to enforce the applications law against enforcement by states or private parties.",
            "rationale": "Section 1(d) says attempted enforcement by the States or private parties represents an encroachment on the powers of the Executive, and directs the Attorney General to preserve the Executive's exclusive authority."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-06-24",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14310 document record, 90 FR 26913",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/06/24/2025-11682/further-extending-the-tiktok-enforcement-delay",
            "note": "Signed 2025-06-19 and published 2025-06-24 at 90 FR 26913. The register's disposition record for this document reads: 'See: EO 14166, January 20, 2025; EO 14258, April 4, 2025; EO 14350, September 16, 2025; EO 14352, September 25, 2025'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14311",
        "executiveOrderNumber": 14311,
        "title": "Establishing a White House Office for Special Peace Missions",
        "actedAt": "2025-06-30",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/07/03/2025-12505/establishing-a-white-house-office-for-special-peace-missions",
        "sourceLabel": "Federal Register — Executive Order 14311, 90 FR 29393",
        "frCitation": "90 FR 29393",
        "frDocumentNumber": "2025-12505",
        "publishedAt": "2025-07-03",
        "issues": [
          {
            "issueKey": "restraint",
            "direction": "advances",
            "isPrimary": true,
            "weight": 70,
            "plain": "Established a White House Office for Special Peace Missions, led by a special envoy, to advance efforts to end ongoing conflicts abroad.",
            "rationale": "Section 1 establishes the Office for Special Peace Missions to assist in bringing about the end of conflict and strife around the world, headed by a Special Envoy for Peace Missions who shall advance efforts aimed at ending ongoing conflicts abroad."
          },
          {
            "issueKey": "no_new_wars",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Created a dedicated office charged with working toward the end of ongoing conflicts abroad.",
            "rationale": "Section 1 says the Special Envoy shall advance efforts aimed at ending ongoing conflicts abroad, in coordination with State, Defense, and other agencies."
          },
          {
            "issueKey": "america_first_fp",
            "direction": "advances",
            "isPrimary": false,
            "weight": 35,
            "plain": "Placed the peace missions office inside the White House Office to coordinate conflict-ending efforts across agencies.",
            "rationale": "Section 1 places the office within the White House Office and directs coordination with the Department of State, the Department of Defense, and other agencies."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-07-03",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14311 document record, 90 FR 29393",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/07/03/2025-12505/establishing-a-white-house-office-for-special-peace-missions",
            "note": "Signed 2025-06-30 and published 2025-07-03 at 90 FR 29393. The register's disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14312",
        "executiveOrderNumber": 14312,
        "title": "Providing for the Revocation of Syria Sanctions",
        "actedAt": "2025-06-30",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/07/03/2025-12506/providing-for-the-revocation-of-syria-sanctions",
        "sourceLabel": "Federal Register — Executive Order 14312, 90 FR 29395",
        "frCitation": "90 FR 29395",
        "frDocumentNumber": "2025-12506",
        "publishedAt": "2025-07-03",
        "issues": [
          {
            "issueKey": "restraint",
            "direction": "advances",
            "isPrimary": true,
            "weight": 75,
            "plain": "Ended the national emergency on Syria and revoked six earlier Syria sanctions orders, while keeping sanctions on Assad-era abusers, captagon traffickers, and terrorists.",
            "rationale": "Section 3 terminates the national emergency declared in Executive Order 13338 and revokes that order and five others effective July 1, 2025. Section 4 expands Executive Order 13894 to cover former Assad regime officials and captagon trafficking."
          },
          {
            "issueKey": "america_first_fp",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Set a policy of supporting a stable, unified Syria that does not offer a safe haven for terrorist organizations.",
            "rationale": "Section 1 says the United States is committed to supporting a Syria that is stable, unified, and at peace with itself and its neighbors, and that does not offer a safe haven for terrorist organizations."
          },
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Directed waivers allowing relaxation of export controls and other restrictions on Syria.",
            "rationale": "Section 2 directs the issuance of waivers that permit the relaxation of export controls and other restrictions on Syria."
          },
          {
            "issueKey": "tough_on_crime",
            "direction": "advances",
            "isPrimary": false,
            "weight": 35,
            "plain": "Kept and expanded sanctions aimed at accountability for war crimes, human rights abuses, and narcotics trafficking tied to the former Assad regime.",
            "rationale": "Section 4 finds that additional steps are needed for accountability for perpetrators of war crimes, human rights violations, and narcotics trafficking, and expands blocking sanctions."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-07-03",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14312 document record, 90 FR 29395",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/07/03/2025-12506/providing-for-the-revocation-of-syria-sanctions",
            "note": "Signed 2025-06-30 and published 2025-07-03 at 90 FR 29395. The register's disposition record for this document reads: 'Revokes: EO 13338, May 11, 2004; EO 13399, April 25, 2006; EO 13460, February 13, 2008; EO 13572, April 29, 2011; EO 13573, May 18, 2011; EO 13582, August 17, 2011 Amends: EO 13606, April 22, 2012; EO 13894, October 14, 2019 See: EO 13224, September 23, 2001; Notice of September 30, 2025; Notice of September 30, 2026'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14313",
        "executiveOrderNumber": 14313,
        "title": "Establishing the President's Make America Beautiful Again Commission",
        "actedAt": "2025-07-03",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/07/09/2025-12774/establishing-the-presidents-make-america-beautiful-again-commission",
        "sourceLabel": "Federal Register — Executive Order 14313, 90 FR 30197",
        "frCitation": "90 FR 30197",
        "frDocumentNumber": "2025-12774",
        "publishedAt": "2025-07-09",
        "issues": [
          {
            "issueKey": "lands_preserve",
            "direction": "advances",
            "isPrimary": true,
            "weight": 75,
            "plain": "Established the President's Make America Beautiful Again Commission to advise on conserving national parks and natural resources and recovering fish and wildlife.",
            "rationale": "Section 1 says the Administration will prioritize conserving national parks and outdoor recreation areas. Section 3 establishes the Commission. Section 4 directs recommendations on conservation and recovery of fish and wildlife."
          },
          {
            "issueKey": "water",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Directed the commission to recommend ways to expand access to clean drinking water and restore aquatic ecosystems.",
            "rationale": "Section 4(d) directs recommending solutions to expand access to clean drinking water and restore aquatic ecosystems to improve water quality and availability."
          },
          {
            "issueKey": "travel_tourism",
            "direction": "advances",
            "isPrimary": false,
            "weight": 45,
            "plain": "Directed policies to expand access to public lands, parks, and forests for outdoor recreation.",
            "rationale": "Section 2(b) directs expanded access to public lands and waters for recreation, hunting, and fishing. Section 4(e) directs policies to expand access while promoting outdoor recreation."
          },
          {
            "issueKey": "gov_regulation",
            "direction": "advances",
            "isPrimary": false,
            "weight": 35,
            "plain": "Directed federal land agencies to cut bureaucratic delays and favor voluntary conservation over regulation.",
            "rationale": "Section 2(d) directs cutting bureaucratic delays that hinder effective environmental management. Section 4(c) directs policies to recover fish and wildlife through collaboration rather than regulation."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-07-09",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14313 document record, 90 FR 30197",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/07/09/2025-12774/establishing-the-presidents-make-america-beautiful-again-commission",
            "note": "Signed 2025-07-03 and published 2025-07-09 at 90 FR 30197. The register's disposition record for this document reads: 'See: EO 14430, September 17, 2026'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14314",
        "executiveOrderNumber": 14314,
        "title": "Making America Beautiful Again by Improving Our National Parks",
        "actedAt": "2025-07-03",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/07/09/2025-12775/making-america-beautiful-again-by-improving-our-national-parks",
        "sourceLabel": "Federal Register — Executive Order 14314, 90 FR 30201",
        "frCitation": "90 FR 30201",
        "frDocumentNumber": "2025-12775",
        "publishedAt": "2025-07-09",
        "issues": [
          {
            "issueKey": "lands_preserve",
            "direction": "advances",
            "isPrimary": true,
            "weight": 75,
            "plain": "Directed higher park fees for foreign visitors, with the added revenue used to improve park infrastructure, and action on the maintenance backlog.",
            "rationale": "Section 2(a) directs a strategy to increase entrance and recreation pass fees for nonresidents. Section 2(b) directs use of increased fee revenue to improve infrastructure. Section 2(e) directs review of the maintenance backlog and implementation of the Legacy Restoration Fund."
          },
          {
            "issueKey": "travel_tourism",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Directed steps to encourage international tourism to national parks and outdoor recreation areas, especially underused ones.",
            "rationale": "Section 2(d) directs work to encourage international tourism to America's national parks and outdoor recreation areas, especially underutilized areas."
          },
          {
            "issueKey": "infrastructure",
            "direction": "advances",
            "isPrimary": false,
            "weight": 50,
            "plain": "Directed investment in national park infrastructure and increased visitor capacity.",
            "rationale": "Section 2(e) directs investment in the infrastructure of national parks and increased visitor capacity."
          },
          {
            "issueKey": "gov_regulation",
            "direction": "advances",
            "isPrimary": false,
            "weight": 40,
            "plain": "Directed review of recreational access rules and steps to rescind those that unnecessarily restrict recreation in national parks.",
            "rationale": "Section 2(f) directs review of recreational access rules and steps to rescind any that unnecessarily restrict recreation in national parks."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-07-09",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14314 document record, 90 FR 30201",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/07/09/2025-12775/making-america-beautiful-again-by-improving-our-national-parks",
            "note": "Signed 2025-07-03 and published 2025-07-09 at 90 FR 30201. The register's disposition record for this document reads: 'Revokes: Memo. of January 12, 2017'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      },
      {
        "actionClass": "executive_order",
        "documentId": "Executive Order 14316",
        "executiveOrderNumber": 14316,
        "title": "Extending the Modification of the Reciprocal Tariff Rates",
        "actedAt": "2025-07-07",
        "term": "47",
        "sourceUrl": "https://www.federalregister.gov/documents/2025/07/10/2025-12962/extending-the-modification-of-the-reciprocal-tariff-rates",
        "sourceLabel": "Federal Register — Executive Order 14316, 90 FR 30823",
        "frCitation": "90 FR 30823",
        "frDocumentNumber": "2025-12962",
        "publishedAt": "2025-07-10",
        "issues": [
          {
            "issueKey": "econ_trade",
            "direction": "advances",
            "isPrimary": true,
            "weight": 70,
            "plain": "Extended until August 1, 2025, the suspension of higher country-specific reciprocal tariff rates for trading partners other than China.",
            "rationale": "Section 1 extends the suspension effectuated by Executive Order 14266 until August 1, 2025, citing discussions with trading partners. Section 2 suspends the listed headings until that date."
          },
          {
            "issueKey": "tariffs_prices",
            "direction": "advances",
            "isPrimary": false,
            "weight": 55,
            "plain": "Kept the lower 10 percent reciprocal rate in place for those trading partners for an additional period instead of the higher country-specific rates.",
            "rationale": "Section 1 describes the suspension of country-specific rates in favor of a 10 percent rate, and extends that suspension."
          },
          {
            "issueKey": "tariffs_authority",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 45,
            "plain": "Extended the tariff suspension by executive order under emergency economic powers.",
            "rationale": "The order cites the International Emergency Economic Powers Act and modifies the Harmonized Tariff Schedule."
          },
          {
            "issueKey": "tariffs_growth",
            "direction": "opposes",
            "isPrimary": false,
            "weight": 40,
            "plain": "Kept higher country-specific reciprocal duties suspended rather than letting them resume.",
            "rationale": "Section 1 extends the suspension of the additional country-specific ad valorem rates until August 1, 2025."
          }
        ],
        "status": [
          {
            "status": "in_force",
            "effectiveAt": "2025-07-10",
            "authority": "Issued by the President and published in the Federal Register",
            "basis": "register_disposition",
            "sourceLabel": "Federal Register — Executive Order 14316 document record, 90 FR 30823",
            "sourceUrl": "https://www.federalregister.gov/documents/2025/07/10/2025-12962/extending-the-modification-of-the-reciprocal-tariff-rates",
            "note": "Signed 2025-07-07 and published 2025-07-10 at 90 FR 30823. The register's disposition record for this document reads: 'See: EO 14257, April 2, 2025; EO 14266, April 9, 2025; EO 14298, May 12, 2025; Notice of March 24, 2026 (91 FR 15517)'. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document's status in the register and is not a statement about any challenge to it."
          }
        ]
      }
    ]
  };
})();
