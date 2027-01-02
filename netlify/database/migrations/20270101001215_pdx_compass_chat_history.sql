-- Compass chat history tied to a signed-in account.
-- One row per signed-in (non-anonymous) account: the most recent Compass
-- messages (floating Compass and the /compass page), plus when the account
-- last cleared its history. Signed-out visitors keep Compass history only for
-- the current browser session; nothing about them is stored here.
CREATE TABLE IF NOT EXISTS pdx_compass_chat_history (
  uid text PRIMARY KEY,
  messages jsonb NOT NULL DEFAULT '[]'::jsonb,
  cleared_at timestamptz,
  write_window_start timestamptz,
  write_count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
