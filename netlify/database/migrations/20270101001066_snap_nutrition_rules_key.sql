-- ─────────────────────────────────────────────────────────────────
-- SNAP Nutrition Rules key (snap_nutrition_rules), Dec 27, 2026.
--
-- Added at the owner's request. What SNAP benefits may be spent on — nutrition
-- rules such as barring sugary drinks, candy or other unhealthy items — distinct
-- from snap_benefits, which tracks SNAP funding, benefit size, state cost-sharing
-- and who qualifies. A narrower key under SNAP Food Assistance (snap_benefits),
-- same family.
--
-- The deep-root seed (20270101001055) is applied and append-only, so the new
-- issue_nodes row is added here. No bills are mapped.
-- ─────────────────────────────────────────────────────────────────

INSERT INTO "dd_issue_keys" ("issue_key") VALUES ('snap_nutrition_rules')
ON CONFLICT ("issue_key") DO NOTHING;
--> statement-breakpoint

INSERT INTO "issue_nodes" (
  "key", "parent_key", "branch_key", "depth", "sort_order",
  "label", "short_label", "description", "is_branch", "is_scorable"
) VALUES
  ('snap_nutrition_rules', 'snap_benefits', 'spending_debt_waste', 3, 10, '🥤 SNAP Nutrition Rules', 'Restrict SNAP purchases of sugary drinks and other unhealthy items', '', false, true)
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
