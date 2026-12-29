-- ─────────────────────────────────────────────────────────────────────────────
-- Fourteenth core topic: Transparency & Ethics (transparency_ethics)
-- ─────────────────────────────────────────────────────────────────────────────
-- Owner decision, Dec 28 2026: the transparency and ethics topics move out of
-- Checks, Balances & Government Reform into their own core topic.
-- Moved: gov_transparency, epstein_files_transparency, campaign_finance,
-- lobbying_revolving_door (stays under gov_transparency), stock_trading_ban,
-- scotus_ethics (was under scotus_reform, now directly under the new core),
-- one_subject_rule. Checks and Balances keeps its other 18 keys.
-- Updates issue_nodes only; no bill mappings change.
-- ─────────────────────────────────────────────────────────────────────────────

INSERT INTO "issue_nodes" (
  "key", "parent_key", "branch_key", "depth", "sort_order",
  "label", "short_label", "description", "is_branch", "is_scorable"
) VALUES
  ('transparency_ethics', NULL, 'transparency_ethics', 0, 105, '🔍 Transparency & Ethics', 'Transparency & Ethics', 'Opening government records to the public, releasing the Epstein files, money in politics, the revolving door between office and lobbying, stock trading by members of Congress, ethics rules for Supreme Court justices, and keeping each bill to one subject.', true, false);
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
--> statement-breakpoint

UPDATE "issue_nodes" SET "parent_key" = 'transparency_ethics', "branch_key" = 'transparency_ethics', "updated_at" = now()
WHERE "key" = 'gov_transparency';
--> statement-breakpoint

UPDATE "issue_nodes" SET "parent_key" = 'transparency_ethics', "branch_key" = 'transparency_ethics', "updated_at" = now()
WHERE "key" = 'epstein_files_transparency';
--> statement-breakpoint

UPDATE "issue_nodes" SET "parent_key" = 'transparency_ethics', "branch_key" = 'transparency_ethics', "updated_at" = now()
WHERE "key" = 'campaign_finance';
--> statement-breakpoint

UPDATE "issue_nodes" SET "parent_key" = 'transparency_ethics', "branch_key" = 'transparency_ethics', "updated_at" = now()
WHERE "key" = 'stock_trading_ban';
--> statement-breakpoint

UPDATE "issue_nodes" SET "parent_key" = 'transparency_ethics', "branch_key" = 'transparency_ethics', "updated_at" = now()
WHERE "key" = 'one_subject_rule';
--> statement-breakpoint

UPDATE "issue_nodes" SET "parent_key" = 'transparency_ethics', "branch_key" = 'transparency_ethics', "depth" = 1, "sort_order" = 150, "updated_at" = now()
WHERE "key" = 'scotus_ethics';
--> statement-breakpoint

UPDATE "issue_nodes" SET "branch_key" = 'transparency_ethics', "updated_at" = now()
WHERE "key" = 'lobbying_revolving_door';
--> statement-breakpoint

UPDATE "issue_nodes" SET "description" = 'War powers, the power of the purse, congressional oversight, court orders and court structure, the line between federal and state authority, control of the career civil service, term limits, and the rules that decide who holds power and on what terms.', "updated_at" = now()
WHERE "key" = 'checks_and_balances';
