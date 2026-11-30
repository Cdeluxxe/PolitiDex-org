CREATE TABLE "pdx_ptr_filings" (
	"key" text PRIMARY KEY,
	"pid" text NOT NULL,
	"chamber" text NOT NULL,
	"url" text NOT NULL,
	"filed" text,
	"kind" text NOT NULL,
	"trades" jsonb,
	"parsed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pdx_ptr_trades" (
	"pid" text PRIMARY KEY,
	"chamber" text,
	"record" jsonb,
	"as_of" timestamp with time zone,
	"last_attempt_at" timestamp with time zone,
	"last_status" text,
	"last_error" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "pdx_ptr_filings_pid_idx" ON "pdx_ptr_filings" ("pid");--> statement-breakpoint
CREATE INDEX "pdx_ptr_trades_last_attempt_idx" ON "pdx_ptr_trades" ("last_attempt_at");