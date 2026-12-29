-- ─────────────────────────────────────────────────────────────────────────────
-- Pipeline Two — automated intake of stated-position cards
-- ─────────────────────────────────────────────────────────────────────────────
-- Pipeline Two takes the stance cards the drips stage (GovInfo hearings,
-- YouTube, X, speeches), runs the hard gates in
-- netlify/lib/pipeline-two-gates.mjs, and writes each card's outcome:
--   · published — every gate passed at high confidence: one row in
--     pdx_stated_positions (the same table the Evidence Locker promotion
--     writes), tagged pipeline_label = 'pipeline_two' and its source lane;
--   · review    — borderline (speaker unresolved, summary not good enough,
--     contradicts a locked ground-truth label, issue already has a card from
--     another source): kept in pdx_pipeline_two_intake for the curator;
--   · rejected  — a hard gate failed (quote not verbatim, not a primary
--     source, unknown issue key or politician, bad direction);
--   · duplicate — the same person, issue key and source is already a card.
-- The intake table is the audit log and the review queue (decision = 'review').
-- Additive only: four nullable columns on pdx_stated_positions (NULL on every
-- existing row, which stays a pipeline-one promotion) and one new table.
ALTER TABLE "pdx_stated_positions" ADD COLUMN "pipeline_label" text;
--> statement-breakpoint
ALTER TABLE "pdx_stated_positions" ADD COLUMN "source_lane" text;
--> statement-breakpoint
ALTER TABLE "pdx_stated_positions" ADD COLUMN "quote" text;
--> statement-breakpoint
ALTER TABLE "pdx_stated_positions" ADD COLUMN "summary" text;
--> statement-breakpoint
CREATE INDEX "pdx_stated_positions_pipeline_label_idx" ON "pdx_stated_positions" ("pipeline_label");
--> statement-breakpoint
CREATE TABLE "pdx_pipeline_two_intake" (
	"id" serial PRIMARY KEY,
	"card_hash" text NOT NULL,
	"pipeline_label" text DEFAULT 'pipeline_two' NOT NULL,
	"source_lane" text NOT NULL,
	"politician_id" text NOT NULL,
	"issue_key" text NOT NULL,
	"stance" text,
	"quote" text DEFAULT '' NOT NULL,
	"summary" text,
	"title" text,
	"source_url" text DEFAULT '' NOT NULL,
	"source_label" text,
	"source_date" text,
	"confidence" numeric(4,2),
	"decision" text NOT NULL,
	"reasons" jsonb DEFAULT '[]' NOT NULL,
	"gates" jsonb DEFAULT '{}' NOT NULL,
	"speaker" jsonb,
	"ground_truth" text,
	"review_status" text DEFAULT 'pending' NOT NULL,
	"review_note" text,
	"reviewed_by" text,
	"reviewed_at" timestamp with time zone,
	"stated_position_id" integer,
	"batch" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pdx_pipeline_two_intake_decision_check" CHECK ("decision" in ('published', 'review', 'rejected', 'duplicate')),
	CONSTRAINT "pdx_pipeline_two_intake_review_status_check" CHECK ("review_status" in ('pending', 'approved', 'rejected')),
	CONSTRAINT "pdx_pipeline_two_intake_lane_check" CHECK ("source_lane" in ('govinfo_hearing', 'youtube', 'x', 'speech'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX "pdx_pipeline_two_intake_card_hash_unique" ON "pdx_pipeline_two_intake" ("card_hash");
--> statement-breakpoint
CREATE INDEX "pdx_pipeline_two_intake_decision_idx" ON "pdx_pipeline_two_intake" ("decision","review_status");
--> statement-breakpoint
CREATE INDEX "pdx_pipeline_two_intake_pid_key_idx" ON "pdx_pipeline_two_intake" ("politician_id","issue_key");
