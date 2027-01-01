-- Filtered older chat messages and politician comments for environments where
-- the production-only Firebase service account is not available (deploy previews),
-- or if that credential is missing.
CREATE TABLE IF NOT EXISTS pdx_legacy_comments (
  id TEXT PRIMARY KEY,
  pid TEXT NOT NULL,
  name TEXT NOT NULL,
  text TEXT NOT NULL,
  parent_id TEXT,
  likes INTEGER NOT NULL DEFAULT 0,
  dislikes INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS pdx_legacy_comments_pid_idx ON pdx_legacy_comments (pid, created_at);
