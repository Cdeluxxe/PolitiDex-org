-- Shared history for Compass and the All-Seeing Eye.
-- One row per signed-in account: the recent page views, Eye searches and
-- Compass topics the account chose to keep, plus when the account last cleared it.
-- Signed-out visitors keep the same history in their own browser only.
CREATE TABLE IF NOT EXISTS pdx_shared_history (
  uid text PRIMARY KEY,
  entries jsonb NOT NULL DEFAULT '[]'::jsonb,
  cleared_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
