# New issue key backfill

When a new stance issue key is added, `scripts/backfill-new-key.mjs` looks for
positions on it for every politician, in two passes:

- **(A) Re-mine.** Sources already processed: the hearings listed in
  `/workspace/govinfo-drip-staging/processed-hearings.json`, every hearing package
  that produced a staged card in the drip and pipeline folders, and parked Gemini
  video transcripts found on the box. Hearing HTML is read from the saved copy in
  `/workspace/govinfo-source-cache`, or fetched once from the saved GovInfo URL and
  cached there. Nothing is searched again.
- **(B) Deep dive.** GovInfo full-text search of hearings (CHRG) and the
  Congressional Record (CREC) for the key's terms, skipping hearings pass A already
  covered. Scope: the 120th Congress back through the 116th in full; for the 115th
  and earlier, only currently serving officeholders and active candidates.
  About one third of the deep-dive budget (`--max-deep`, default 140 sources) is
  reserved for sources that name one of the current top five in
  `db/most-talked-about.json`.

## Rules the script follows

- Only the politician's own verbatim words, cut from the primary source text. A
  summary is never used as a quote. Read-aloud quotations, questions, study
  citations, letters read into the record, table-of-contents lines and appendix
  material (prepared witness statements, submissions for the record) are dropped.
- Hearing speakers are matched against the committee roster printed before the
  contents pages, so a witness who shares a surname with a politician is not
  matched to that politician.
- Direction comes from the per-key patterns in `scripts/backfill-new-key-defs.json`.
- Exact duplicate quotes for the same person are blocked. A different quote on the
  same topic is kept as extra evidence.
- Quotes already on file for the key are skipped: curated stance bundles and
  stated-position rows written by migrations (for example PR #2062's review
  decisions for `corporate_bailouts` and `education_dept`).
- Every card goes through the existing Pipeline Two gates locally with dryRun.
  Pipeline quotes never override curated cards; a conflicting direction goes to
  admin review. Nothing is published. `--live` is refused.

## Run it for a future key

1. If the key is new, register it through the normal key registration first. This
   script does not register keys.
2. Add the key to `scripts/backfill-new-key-defs.json`: search `terms`, card
   `titles` (start them with "For" or "Against", not "Supports" or "Opposes"),
   and `direction` patterns for support and oppose.
3. Run a dry run:

       node scripts/backfill-new-key.mjs --key <issue_key> --pass both

   Options: `--terms "a,b"` overrides the terms, `--pass A|B|both`,
   `--out DIR` (default `/workspace/new-key-backfill/<key>`), `--cache DIR`,
   `--max-deep N`, `--transcripts DIR`, `--no-fetch` (cache only), and
   `--preview https://deploy-preview-N--politidex-org.netlify.app` to also send
   the cards to that preview's intake endpoint with `dryRun=1` (token read from
   `/home/box/.secrets/pipeline_two_intake_token`).
4. Review `cards.json` and `results.json` in the output folder before anything
   is published.

## First run (January 1, 2027)

Dry run only. Keys `corporate_bailouts` and `education_dept` are registered by
PR #2062 (migrations 20270101001186 and 20270101001187); `disaster_resilience`
already existed. This branch adds no migration and registers no key.

| Key | Pass | Sources scanned | Candidate quotes | Cards | Would publish | Would attach | Review | Rejected | Already on file, skipped |
|---|---|---|---|---|---|---|---|---|---|
| corporate_bailouts | A | 216 | 19 | 1 | 1 | 0 | 0 | 0 | 1 (AOC, PR #2062) |
| corporate_bailouts | B | 137 | 262 | 9 | 3 | 6 | 0 | 0 | |
| education_dept | A | 216 | 158 | 8 | 7 | 1 | 0 | 0 | 2 (Hayes, Mark Harris, PR #2062) |
| education_dept | B | 136 | 511 | 16 | 4 | 9 | 1 | 2 | |
| disaster_resilience | A | 216 | 567 | 4 | 4 | 0 | 0 | 0 | 0 |
| disaster_resilience | B | 138 | 1064 | 7 | 3 | 1 | 0 | 3 | |

Pass A had 229 processed sources; 14 were unavailable. GovInfo search returned up
to 3,000 hits per collection, and the deep dive read the budgeted share of them.

## Roll call votes (listed, not mapped)

The voting-record tables hold measures from the 115th Congress on. The 2008
bailout votes are from the 110th, so they are listed here and not mapped.

### corporate_bailouts

| Date | Chamber | Measure | Vote | Result | Source |
|---|---|---|---|---|---|
| Sep 29, 2008 | House | H.R. 3997, first Emergency Economic Stabilization vote | Roll 674, 205-228 | Failed | https://clerk.house.gov/evs/2008/roll674.xml |
| Oct 1, 2008 | Senate | H.R. 1424, Emergency Economic Stabilization Act of 2008 | Vote 213, 74-25 | Passed | https://www.senate.gov/legislative/LIS/roll_call_votes/vote1102/vote_110_2_00213.htm |
| Oct 3, 2008 | House | H.R. 1424, Emergency Economic Stabilization Act of 2008 | Roll 681, 263-171 | Passed | https://clerk.house.gov/evs/2008/roll681.xml |
| Dec 10, 2008 | House | H.R. 7321, Auto Industry Financing and Restructuring Act | Roll 690, 237-170 | Passed | https://clerk.house.gov/evs/2008/roll690.xml |
| Dec 11, 2008 | Senate | Cloture on the motion to proceed to H.R. 7005, the vehicle for the auto rescue | Vote 215, 52-35 | Rejected | https://www.senate.gov/legislative/LIS/roll_call_votes/vote1102/vote_110_2_00215.htm |
| Jan 15, 2009 | Senate | S.J.Res. 5, disapproval of the second TARP tranche | Vote 5, 42-52 | Defeated | https://www.senate.gov/legislative/LIS/roll_call_votes/vote1111/vote_111_1_00005.htm |
| Jan 21, 2009 | House | H.R. 384, TARP Reform and Accountability Act | Roll 26, 260-166 | Passed | https://clerk.house.gov/evs/2009/roll026.xml |
| Jan 22, 2009 | House | H.J.Res. 3, disapproval of the second TARP tranche | Roll 27, 270-155 | Passed | https://clerk.house.gov/evs/2009/roll027.xml |

On the disapproval votes, a yea is a vote to block the remaining TARP money.

### education_dept

| Date | Chamber | Measure | Vote | Result | Source |
|---|---|---|---|---|---|
| Mar 24, 2023 | House | H.R. 5, Massie amendment No. 15: sense of Congress that the Department's elementary and secondary education functions should be terminated by Dec 31, 2023 | Roll 156, 161-265 | Failed | https://clerk.house.gov/evs/2023/roll156.xml |

H.R. 899 (119th Congress), "To terminate the Department of Education", was
introduced and no floor vote was found. No Senate floor vote on abolishing the
Department was found; S.Amdt. 1538 (Apr 3, 2025) was a point of order against
abolition legislation and was ordered to lie on the table.
