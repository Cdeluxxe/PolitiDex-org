-- ─────────────────────────────────────────────────────────────────────────────
-- Executive Enactment Record — re-key Executive Orders 14418 and 14419 from
-- immigration_reform to birthright_citizenship.
-- ─────────────────────────────────────────────────────────────────────────────
-- Wave 8 (20260831000000_seed_exec_actions_wave8.sql) is applied and frozen. It
-- filed both orders under immigration_reform, whose chip is "Create earned
-- pathways to citizenship for long-settled immigrants", because the President's
-- stated position "Birthright Citizenship & Courts" was itself filed there.
-- Neither order is about pathways to citizenship:
--
--   EO 14418, Continuing To Protect the Meaning and Value of American
--     Citizenship (2026-08-06, 91 FR 51991): directs agencies to stop issuing or
--     accepting documents recognizing citizenship for certain people born here
--     to two noncitizen parents. It narrows who is treated as a citizen at birth.
--   EO 14419, Ending Birth Tourism (2026-08-06, 91 FR 51993): sets preventing
--     entry on a temporary visa in order to give birth on U.S. soil as policy.
--
-- birthright_citizenship is "Keep automatic citizenship for every child born on
-- U.S. soil, as the Fourteenth Amendment has long been read", so a measure that
-- narrows citizenship at birth opposes it. The 119th bills that limit birthright
-- citizenship (H.R. 569, S. 304, S. 4954, H.R. 9854) are recorded yea_opposes on
-- this key for the same reason. The rows therefore move to
-- birthright_citizenship with support_meaning yea_opposes. Weight and is_primary
-- are preserved. EO 14419's border_security and deportations rows are untouched.
--
-- Curated source of truth db/exec-action-seed.json carries the same move
-- (direction "opposes"), and exec-action-data.js is regenerated from it.
--
-- Idempotent: each UPDATE only matches a row still on immigration_reform, and
-- skips it if the target row already exists.
-- ─────────────────────────────────────────────────────────────────────────────

UPDATE vr_measure_issues
   SET issue_key = 'birthright_citizenship',
       support_meaning = 'yea_opposes'
 WHERE issue_key = 'immigration_reform'
   AND measure_id IN (
     SELECT id FROM vr_measures
      WHERE measure_type = 'executive_order' AND chamber = 'executive'
        AND number = 'Executive Order 14418'
   )
   AND NOT EXISTS (
     SELECT 1 FROM vr_measure_issues already
      WHERE already.measure_id = vr_measure_issues.measure_id
        AND already.issue_key = 'birthright_citizenship'
   );

UPDATE vr_measure_issues
   SET issue_key = 'birthright_citizenship',
       support_meaning = 'yea_opposes'
 WHERE issue_key = 'immigration_reform'
   AND measure_id IN (
     SELECT id FROM vr_measures
      WHERE measure_type = 'executive_order' AND chamber = 'executive'
        AND number = 'Executive Order 14419'
   )
   AND NOT EXISTS (
     SELECT 1 FROM vr_measure_issues already
      WHERE already.measure_id = vr_measure_issues.measure_id
        AND already.issue_key = 'birthright_citizenship'
   );
