CREATE TABLE "crec_wrong_read_flags" (
	"id" serial PRIMARY KEY,
	"remark_id" integer NOT NULL,
	"topic" text NOT NULL,
	"politician_id" text,
	"record_date" text,
	"locker_key" text,
	"position" text,
	"note" text DEFAULT '' NOT NULL,
	"flagged_by" text,
	"flagged_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "crec_wrong_read_flags_remark_topic_unique" ON "crec_wrong_read_flags" ("remark_id","topic");--> statement-breakpoint
CREATE INDEX "crec_wrong_read_flags_flagged_at_idx" ON "crec_wrong_read_flags" ("flagged_at");