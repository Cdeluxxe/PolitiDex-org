-- Preview fallback for community claims (Firestore "claims") where the
-- production-only Firebase service account is not available.
CREATE TABLE IF NOT EXISTS pdx_claims (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  politician TEXT NOT NULL,
  verdict TEXT NOT NULL,
  claim TEXT NOT NULL,
  evidence_url TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT '',
  likes INTEGER NOT NULL DEFAULT 0,
  dislikes INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS pdx_claims_created_idx ON pdx_claims (created_at);
