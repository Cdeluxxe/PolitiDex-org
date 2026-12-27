-- ─────────────────────────────────────────────────────────────────
-- Long-Term Mortgages key (housing_long_term_mortgages), Dec 27, 2026.
--
-- Added at the owner's request. Very long mortgage terms, such as 50-year
-- mortgages and other proposals to stretch home loans well past the standard
-- 30 years — distinct from housing_first_time, which tracks help for
-- first-time and young buyers. A narrower key under Housing Affordability
-- (housing), same family.
--
-- The deep-root seed (20270101001055) is applied and append-only, so the new
-- issue_nodes row is added here. No bills are mapped.
-- ─────────────────────────────────────────────────────────────────

INSERT INTO "dd_issue_keys" ("issue_key") VALUES ('housing_long_term_mortgages')
ON CONFLICT ("issue_key") DO NOTHING;
--> statement-breakpoint

INSERT INTO "issue_nodes" (
  "key", "parent_key", "branch_key", "depth", "sort_order",
  "label", "short_label", "description", "is_branch", "is_scorable"
) VALUES
  ('housing_long_term_mortgages', 'housing', 'economy_cost_of_living', 2, 160, '🏦 Long-Term Mortgages', 'Offer 50-year and other very long-term home mortgages', '', false, true)
ON CONFLICT ("key") DO UPDATE SET
  "parent_key" = EXCLUDED."parent_key",
  "branch_key" = EXCLUDED."branch_key",
  "depth" = EXCLUDED."depth",
  "sort_order" = EXCLUDED."sort_order",
  "label" = EXCLUDED."label",
  "short_label" = EXCLUDED."short_label",
  "description" = EXCLUDED."description",
  "is_branch" = EXCLUDED."is_branch",
  "is_scorable" = EXCLUDED."is_scorable",
  "updated_at" = now();
