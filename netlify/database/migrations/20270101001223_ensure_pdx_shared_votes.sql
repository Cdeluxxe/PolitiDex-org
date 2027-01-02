-- Ensure the existing shared-votes fallback table is present; existing data is unchanged.
-- Preview fallback for the shared Firestore "votes" tallies (politician
-- likes/dislikes and mandate agenda votes) where the production-only Firebase
-- service account is not available.
CREATE TABLE IF NOT EXISTS pdx_shared_votes (
  pid TEXT PRIMARY KEY,
  likes INTEGER NOT NULL DEFAULT 0,
  dislikes INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
