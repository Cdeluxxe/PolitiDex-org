CREATE TABLE "pdx_lda_lobbying" (
	"pid" text PRIMARY KEY,
	"record" jsonb,
	"filings" jsonb,
	"scan" jsonb,
	"as_of" timestamp with time zone,
	"last_attempt_at" timestamp with time zone,
	"last_status" text,
	"last_error" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "pdx_lda_lobbying_last_attempt_idx" ON "pdx_lda_lobbying" ("last_attempt_at");