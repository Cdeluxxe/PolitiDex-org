CREATE TABLE "crec_floor_remarks" (
	"id" serial PRIMARY KEY,
	"package_id" text NOT NULL,
	"granule_id" text NOT NULL,
	"turn_index" integer NOT NULL,
	"record_date" text NOT NULL,
	"chamber" text NOT NULL,
	"speaker_label" text NOT NULL,
	"speaker_name" text,
	"bioguide_id" text,
	"politician_id" text,
	"match_method" text,
	"granule_title" text DEFAULT '' NOT NULL,
	"raw_text" text NOT NULL,
	"source_url" text NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "crec_floor_remarks_chamber_check" CHECK ("chamber" in ('house', 'senate'))
);
--> statement-breakpoint
CREATE TABLE "crec_pull_runs" (
	"id" serial PRIMARY KEY,
	"ran_at" timestamp with time zone DEFAULT now() NOT NULL,
	"package_id" text,
	"record_date" text,
	"granules_floor" integer DEFAULT 0 NOT NULL,
	"granules_done" integer DEFAULT 0 NOT NULL,
	"granules_this_run" integer DEFAULT 0 NOT NULL,
	"remarks_pulled" integer DEFAULT 0 NOT NULL,
	"remarks_stored" integer DEFAULT 0 NOT NULL,
	"matched" integer DEFAULT 0 NOT NULL,
	"unlinked" integer DEFAULT 0 NOT NULL,
	"complete" boolean DEFAULT false NOT NULL,
	"errors" jsonb DEFAULT '[]' NOT NULL,
	"summary" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "crec_floor_remarks_turn_unique" ON "crec_floor_remarks" ("granule_id","turn_index");--> statement-breakpoint
CREATE INDEX "crec_floor_remarks_date_idx" ON "crec_floor_remarks" ("record_date");--> statement-breakpoint
CREATE INDEX "crec_floor_remarks_politician_idx" ON "crec_floor_remarks" ("politician_id");--> statement-breakpoint
CREATE INDEX "crec_pull_runs_ran_at_idx" ON "crec_pull_runs" ("ran_at");