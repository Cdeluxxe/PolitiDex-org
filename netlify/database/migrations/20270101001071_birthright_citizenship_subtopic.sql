-- ─────────────────────────────────────────────────────────────────────────────
-- Birthright Citizenship as a subtopic of Pathways to Citizenship, Dec 27, 2026.
--
-- Added at the owner's request. birthright_citizenship already exists as its own
-- key, and Trump's "Birthright Citizenship & Courts" card and Executive Orders
-- 14418 and 14419 already sit on it (20270101001064). In the deep-root tree
-- (20270101001055) it sat directly under the immigration_border branch, beside
-- immigration_reform. This moves it one level down, under immigration_reform
-- (Pathways to Citizenship), the same way 20270101001065 places
-- federal_childcare_role under child_care, so the subtopic tree shows it as a
-- branch of that topic.
--
-- Tree placement only. ISSUE_MAP does not gain parent: 'immigration_reform',
-- because parent fallback borrows the parent's votes and the two keys point
-- opposite ways: 'support' on birthright_citizenship = keep birthright
-- citizenship, while 'support' on immigration_reform = create earned pathways.
--
-- The deep-root seed is applied and append-only, so the row is updated here.
-- Idempotent: re-applying writes the same values.
-- ─────────────────────────────────────────────────────────────────────────────

UPDATE "issue_nodes" SET
  "parent_key" = 'immigration_reform',
  "depth" = 2,
  "updated_at" = now()
WHERE "key" = 'birthright_citizenship';
