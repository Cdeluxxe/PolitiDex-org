-- ─────────────────────────────────────────────────────────────────────────────
-- Who pays for the ID and address check — voice_verify_credit + voice_verify_member_starts
-- ─────────────────────────────────────────────────────────────────────────────
-- WHAT THIS ADDS. Two tables for who pays Didit for the ID and address check.
--
-- 1. voice_verify_credit: one row per paid Stripe
-- Checkout session for the one-time ($3) ID and address check, which an
-- account that is not a member pays for itself. Each row grants 3 Didit starts.
--
--   account_hash      sha256('member:' + uid), truncated — the same account
--                     hash voice_membership uses; never the uid, and not the
--                     seat-scoped author hash, so a row cannot be joined to a post
--   checkout_id       the Stripe Checkout session that paid; UNIQUE, so a
--                     webhook Stripe delivers twice grants once
--   starts_remaining  Didit starts left on this payment; the CHECK keeps it at
--                     zero or above, and a start is spent with one atomic
--                     decrement only when Didit hands back a session URL
--
-- 2. voice_verify_member_starts: one row per ACCOUNT counting the Didit starts
-- PolitiDex paid for while the account was a member (a start counts only when
-- Didit handed back a session URL). Members get 10 in all; after that the start
-- is refused with a line to contact PolitiDex, and a reset is a hand edit.
--
--   account_hash  the same account hash as above
--   starts_used   raised by one atomic upsert per member start; CHECK >= 0
--
-- IT IS NOT RESIDENCY. Nothing here names a seat. Only the signed Didit decision
-- writes voice_residency; paying, a refund or a chargeback never writes or
-- clears a residency row. Members do not spend voice_verify_credit: PolitiDex pays
-- for their starts, up to the 10 counted in voice_verify_member_starts.
--
-- ONLY THE SIGNED STRIPE WEBHOOK INSERTS voice_verify_credit rows (netlify/functions/membership-webhook.mts),
-- and only for STRIPE_VERIFY_PRICE_ID. No name, email, customer id, card, amount
-- or seat is stored, and no board endpoint reads these tables. The member
-- counter is written only by POST /api/residency-verify's atomic upsert.
--
-- WHY THE VERSION WAS HAND-SET. One version after the applied tail
-- (20261227000000_vr_empty_topics_batch3); the drizzle-generated stamp
-- (20261206175425) sorted behind it. The snapshot.json drizzle generated is
-- carried beside this file untouched. Every statement is guarded, so
-- re-applying is a no-op. It edits no applied migration and alters no table.

CREATE TABLE IF NOT EXISTS "voice_verify_credit" (
	"id" serial PRIMARY KEY,
	"account_hash" text NOT NULL,
	"checkout_id" text NOT NULL,
	"starts_remaining" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "voice_verify_credit_starts_check" CHECK ("starts_remaining" >= 0)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "voice_verify_member_starts" (
	"id" serial PRIMARY KEY,
	"account_hash" text NOT NULL,
	"starts_used" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "voice_verify_member_starts_used_check" CHECK ("starts_used" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "voice_verify_credit_checkout_unique" ON "voice_verify_credit" ("checkout_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "voice_verify_credit_account_idx" ON "voice_verify_credit" ("account_hash");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "voice_verify_member_starts_account_unique" ON "voice_verify_member_starts" ("account_hash");
