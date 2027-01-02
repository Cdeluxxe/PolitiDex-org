-- Shared report queue for member content that had no stored report queue:
-- community comments, district rooms and boards, Sunlight comments, Mandate
-- proposals and the evidence-room chat. Separate from 1210, which the first
-- deploy preview already applied.
CREATE TABLE IF NOT EXISTS pdx_ugc_reports (
  id SERIAL PRIMARY KEY,
  kind TEXT NOT NULL,
  content_id TEXT NOT NULL,
  reporter_uid TEXT NOT NULL,
  reason TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (kind, content_id, reporter_uid)
);
CREATE INDEX IF NOT EXISTS pdx_ugc_reports_open_idx ON pdx_ugc_reports (status, created_at);

-- Moderator removals for content tables that have no status column of their own.
CREATE TABLE IF NOT EXISTS pdx_ugc_hidden (
  kind TEXT NOT NULL,
  content_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (kind, content_id)
);
