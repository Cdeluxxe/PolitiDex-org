CREATE TABLE "vr_exec_action_drafts" (
	"id" serial PRIMARY KEY,
	"document_number" text NOT NULL,
	"measure_type" text NOT NULL,
	"instrument_number" text,
	"number" text,
	"title" text DEFAULT '' NOT NULL,
	"president_id" text,
	"president_name" text,
	"signing_date" timestamp with time zone,
	"publication_date" timestamp with time zone,
	"citation" text,
	"source_url" text NOT NULL,
	"pdf_url" text,
	"disposition_notes" text DEFAULT '' NOT NULL,
	"raw_document" jsonb NOT NULL,
	"raw_text_ref" text,
	"proposed" jsonb NOT NULL,
	"review_status" text DEFAULT 'proposed' NOT NULL,
	"existing_measure_id" integer,
	"promoted_measure_id" integer,
	"promoted_position_id" integer,
	"reviewed_at" timestamp with time zone,
	"reviewed_by" text,
	"review_note" text,
	"draft_version" text NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vr_exec_action_drafts_review_status_check" CHECK ("review_status" in ('proposed', 'approved', 'rejected', 'on_file'))
);
--> statement-breakpoint
CREATE TABLE "vr_exec_action_links" (
	"id" serial PRIMARY KEY,
	"draft_id" integer NOT NULL,
	"relation" text NOT NULL,
	"target_type" text NOT NULL,
	"target_number" text NOT NULL,
	"target_date" text,
	"partial" boolean DEFAULT false NOT NULL,
	"detected_from" text NOT NULL,
	"evidence" text DEFAULT '' NOT NULL,
	"target_measure_id" integer,
	"target_position_id" integer,
	"target_draft_id" integer,
	"proposed_status" jsonb,
	"review_status" text DEFAULT 'proposed' NOT NULL,
	"applied_status_id" integer,
	"reviewed_at" timestamp with time zone,
	"reviewed_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "vr_exec_action_drafts_document_unique" ON "vr_exec_action_drafts" ("document_number");--> statement-breakpoint
CREATE INDEX "vr_exec_action_drafts_review_status_idx" ON "vr_exec_action_drafts" ("review_status");--> statement-breakpoint
CREATE INDEX "vr_exec_action_drafts_number_idx" ON "vr_exec_action_drafts" ("number");--> statement-breakpoint
CREATE UNIQUE INDEX "vr_exec_action_links_unique" ON "vr_exec_action_links" ("draft_id","relation","target_type","target_number");--> statement-breakpoint
CREATE INDEX "vr_exec_action_links_target_idx" ON "vr_exec_action_links" ("target_type","target_number");--> statement-breakpoint
CREATE INDEX "vr_exec_action_links_review_status_idx" ON "vr_exec_action_links" ("review_status");--> statement-breakpoint
ALTER TABLE "vr_exec_action_links" ADD CONSTRAINT "vr_exec_action_links_draft_id_vr_exec_action_drafts_id_fkey" FOREIGN KEY ("draft_id") REFERENCES "vr_exec_action_drafts"("id") ON DELETE CASCADE;