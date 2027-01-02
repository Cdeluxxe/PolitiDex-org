-- Register corporate_bailouts and education_dept in the database issue tree.
-- Safe if another branch has already registered the same keys.
-- disaster_resilience is already a canonical key and is reused unchanged.
-- No bills are mapped.

INSERT INTO "dd_issue_keys" ("issue_key") VALUES
  ('corporate_bailouts'),
  ('education_dept')
ON CONFLICT ("issue_key") DO NOTHING;
--> statement-breakpoint

INSERT INTO "issue_nodes" (
  "key", "parent_key", "branch_key", "depth", "sort_order",
  "label", "short_label", "description", "is_branch", "is_scorable"
) VALUES
  ('corporate_bailouts', 'economy_cost_of_living', 'economy_cost_of_living', 1, 530, '🏦 No Taxpayer Bailouts', 'Oppose taxpayer bailouts of corporations', '', false, true),
  ('education_dept', 'education_parental', 'education_parental', 1, 120, '🏫 Keep the Department of Education', 'Keep the U.S. Department of Education', '', false, true)
ON CONFLICT ("key") DO NOTHING;
