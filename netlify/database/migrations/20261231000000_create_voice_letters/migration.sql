-- ─────────────────────────────────────────────────────────────────────────────
-- Write Your Rep — voice_letter_budget + voice_letters (/api/district-letter)
-- ─────────────────────────────────────────────────────────────────────────────
-- WHAT THIS ADDS. Two small tables for the Write Your Rep letter helper. Colt
-- approved this route and these two tables on Dec 6, 2026.
--
-- 1. voice_letter_budget: the daily AI-draft cap. One row per ACCOUNT per
-- Mountain-time day.
--
--   account_hash  sha256('member:' + uid), truncated — the same account hash
--                 voice_membership uses; never the uid, and not the seat-scoped
--                 author hash, so a row cannot be joined to a letter or a post
--   day           the Mountain-time day, 'YYYY-MM-DD' (CHECK on the shape)
--   drafts        AI drafts handed out that day; CHECK >= 0. Raised by one
--                 atomic upsert that refuses past the cap (1 for verified free
--                 users, a hidden 30 for members)
--
-- No seat and no issue: this table knows how many drafts, never about what.
--
-- 2. voice_letters: "letters written". One row per verified resident, per
-- seat, per issue, per office level, per Mountain-time month, written when
-- they tap "Use this letter". The UNIQUE index on those five makes a second
-- tap that month to the same kind of office a no-op, so nobody can pump a
-- count, while a letter to a House member and a letter to a senator on the
-- same issue both count. Colt approved recording the office level on Dec 6.
--
--   seat_key      the canonical composer seat (FK dd_districts, as voice_takes)
--   issue_key     an ISSUE_MAP key (FK dd_issue_keys, as voice_takes)
--   month         the Mountain-time month, 'YYYY-MM' (CHECK on the shape)
--   office_level  which kind of office the letter went to, set on the server
--                 from the seat: us_senate, us_house, state_senate,
--                 state_house, or governor. Governor is included because
--                 people can already write to their governor; without it
--                 those letters could not be counted. No official's name,
--                 no party. CHECK limits it to those five.
--   author_hash   the same seat-scoped hash the boards already use
--
-- NO ACCOUNT HASH, so nothing here links membership to what a person wrote
-- about. Neither table stores letter text, a name, an email, an address, a
-- party or a support/oppose choice. The tally read hides any count under 5.
--
-- ONLY netlify/functions/district-letter.mts writes these tables, and only
-- after the residency gate (a verified Didit row for that seat) passes.
--
-- WHY THE VERSION WAS HAND-SET. Main's tail is
-- 20261228000000_create_voice_verify_credit. 20261230000000 is already taken
-- by the open batch-3 sides PR, and a previous letter preview already ran
-- 20261229000000 and 20261230000000, so editing those files would be
-- rejected. 20261231000000 is a fresh version this preview has never run.
-- The drizzle-generated stamp (20261206212223) sorted behind the tail.
-- Every statement is guarded, so re-applying is a no-op. It edits no
-- applied migration and alters no existing table. The snapshot.json beside
-- this file includes office_level from the start.

CREATE TABLE IF NOT EXISTS "voice_letter_budget" (
	"id" serial PRIMARY KEY,
	"account_hash" text NOT NULL,
	"day" text NOT NULL,
	"drafts" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "voice_letter_budget_drafts_check" CHECK ("drafts" >= 0),
	CONSTRAINT "voice_letter_budget_day_check" CHECK ("day" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "voice_letters" (
	"id" serial PRIMARY KEY,
	"seat_key" text NOT NULL,
	"issue_key" text NOT NULL,
	"month" text NOT NULL,
	"office_level" text NOT NULL,
	"author_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "voice_letters_month_check" CHECK ("month" ~ '^[0-9]{4}-[0-9]{2}$'),
	CONSTRAINT "voice_letters_office_level_check" CHECK ("office_level" in ('us_senate', 'us_house', 'state_senate', 'state_house', 'governor'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "voice_letter_budget_account_day_unique" ON "voice_letter_budget" ("account_hash","day");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "voice_letters_seat_issue_month_office_author_unique" ON "voice_letters" ("seat_key","issue_key","month","office_level","author_hash");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "voice_letters_seat_month_idx" ON "voice_letters" ("seat_key","month");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "voice_letters_seat_month_office_idx" ON "voice_letters" ("seat_key","month","office_level");
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "voice_letters" ADD CONSTRAINT "voice_letters_seat_key_dd_districts_district_id_fkey"
		FOREIGN KEY ("seat_key") REFERENCES "dd_districts"("district_id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "voice_letters" ADD CONSTRAINT "voice_letters_issue_key_dd_issue_keys_issue_key_fkey"
		FOREIGN KEY ("issue_key") REFERENCES "dd_issue_keys"("issue_key") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
