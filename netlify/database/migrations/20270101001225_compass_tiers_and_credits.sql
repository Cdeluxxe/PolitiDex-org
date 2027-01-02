-- Compass membership tiers (Grand Jury · Ultra) and non-expiring credit top-off packs.
-- 1. voice_membership.tier distinguishes Base Membership ('member', $20/yr) from
--    Grand Jury · Ultra membership ('ultra', $50/yr). Existing rows default to 'member'.
ALTER TABLE voice_membership
  ADD COLUMN IF NOT EXISTS tier TEXT NOT NULL DEFAULT 'member';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'voice_membership_tier_check'
  ) THEN
    ALTER TABLE voice_membership
      ADD CONSTRAINT voice_membership_tier_check CHECK (tier IN ('member', 'ultra'));
  END IF;
END $$;

-- 2. compass_credit_pack: one row per paid Stripe Checkout session for a
--    Compass credit top-off pack (250 / 500 / 1200 credits). Never expires.
--    Only the signature-verified Stripe webhook inserts rows; checkout_id is
--    unique so repeated webhook deliveries grant credits at most once.
CREATE TABLE IF NOT EXISTS compass_credit_pack (
  id SERIAL PRIMARY KEY,
  account_hash TEXT NOT NULL,
  checkout_id TEXT NOT NULL,
  event_id TEXT,
  pack_id TEXT NOT NULL,
  credits_granted INTEGER NOT NULL,
  credits_remaining INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT compass_credit_pack_granted_check CHECK (credits_granted > 0),
  CONSTRAINT compass_credit_pack_remaining_check CHECK (credits_remaining >= 0),
  CONSTRAINT compass_credit_pack_pack_id_check CHECK (pack_id IN ('pack_250', 'pack_500', 'pack_1200'))
);

CREATE UNIQUE INDEX IF NOT EXISTS compass_credit_pack_checkout_unique
  ON compass_credit_pack (checkout_id);

CREATE INDEX IF NOT EXISTS compass_credit_pack_account_idx
  ON compass_credit_pack (account_hash);
