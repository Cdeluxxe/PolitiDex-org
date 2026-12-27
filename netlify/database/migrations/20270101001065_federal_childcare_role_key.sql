-- ─────────────────────────────────────────────────────────────────
-- Federal Role in Child Care key (federal_childcare_role), Dec 27, 2026.
--
-- Added at the owner's request. Whether the federal government should fund or
-- provide childcare services — distinct from child_care, which tracks support or
-- oppose for specific subsidized childcare programs. A narrower key under
-- Affordable Child Care (child_care), same family.
--
-- The deep-root seed (20270101001055) is applied and append-only, so the new
-- issue_nodes row is added here. No bills are mapped.
-- ─────────────────────────────────────────────────────────────────

INSERT INTO "dd_issue_keys" ("issue_key") VALUES ('federal_childcare_role')
ON CONFLICT ("issue_key") DO NOTHING;
--> statement-breakpoint

INSERT INTO "issue_nodes" (
  "key", "parent_key", "branch_key", "depth", "sort_order",
  "label", "short_label", "description", "is_branch", "is_scorable"
) VALUES
  ('federal_childcare_role', 'child_care', 'economy_cost_of_living', 2, 385, '🧸 Federal Role in Child Care', 'Whether the federal government should fund or provide childcare services', '', false, true)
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
