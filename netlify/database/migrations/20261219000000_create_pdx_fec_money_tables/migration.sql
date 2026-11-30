CREATE TABLE "pdx_fec_money" (
	"pid" text PRIMARY KEY,
	"candidate_id" text,
	"cycle" integer,
	"record" jsonb,
	"as_of" timestamp with time zone,
	"last_attempt_at" timestamp with time zone,
	"last_status" text,
	"last_error" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pdx_fec_runs" (
	"id" serial PRIMARY KEY,
	"ran_at" timestamp with time zone DEFAULT now() NOT NULL,
	"cycle" integer,
	"attempted" integer DEFAULT 0 NOT NULL,
	"ok" integer DEFAULT 0 NOT NULL,
	"no_data" integer DEFAULT 0 NOT NULL,
	"failed" integer DEFAULT 0 NOT NULL,
	"calls" integer DEFAULT 0 NOT NULL,
	"stopped_by" text,
	"errors" jsonb,
	"summary" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE INDEX "pdx_fec_money_last_attempt_idx" ON "pdx_fec_money" ("last_attempt_at");--> statement-breakpoint
CREATE INDEX "pdx_fec_runs_ran_at_idx" ON "pdx_fec_runs" ("ran_at");