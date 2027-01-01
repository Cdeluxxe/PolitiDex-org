-- Member blocking for user-generated content (Google Play UGC safety).
-- One row per (blocker, blocked member). A block made from a named surface
-- (community, forum, item threads) stores the blocked member's uid. A block made
-- from an anonymous district board stores only that board's seat-scoped author
-- hash, because voice_* rows never store a uid; it hides that author on that seat.
CREATE TABLE IF NOT EXISTS pdx_user_blocks (
  id SERIAL PRIMARY KEY,
  blocker_uid TEXT NOT NULL,
  blocked_uid TEXT,
  blocked_seat_key TEXT,
  blocked_author_hash TEXT,
  blocked_name TEXT NOT NULL DEFAULT 'Community member',
  source_kind TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT pdx_user_blocks_target_check CHECK (
    blocked_uid IS NOT NULL OR (blocked_seat_key IS NOT NULL AND blocked_author_hash IS NOT NULL)
  ),
  CONSTRAINT pdx_user_blocks_not_self_check CHECK (blocked_uid IS NULL OR blocked_uid <> blocker_uid)
);

CREATE UNIQUE INDEX IF NOT EXISTS pdx_user_blocks_uid_idx
  ON pdx_user_blocks (blocker_uid, blocked_uid)
  WHERE blocked_uid IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS pdx_user_blocks_hash_idx
  ON pdx_user_blocks (blocker_uid, blocked_seat_key, blocked_author_hash)
  WHERE blocked_author_hash IS NOT NULL;

CREATE INDEX IF NOT EXISTS pdx_user_blocks_blocked_uid_idx
  ON pdx_user_blocks (blocked_uid)
  WHERE blocked_uid IS NOT NULL;
