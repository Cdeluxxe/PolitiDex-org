-- Push notification device tokens for PolitiDex native iOS (APNs) and Android (FCM) apps.
CREATE TABLE IF NOT EXISTS pdx_push_devices (
  id SERIAL PRIMARY KEY,
  platform TEXT NOT NULL CHECK (platform IN ('ios', 'android')),
  token TEXT NOT NULL,
  uid TEXT,
  topics JSONB NOT NULL DEFAULT '["ledger_updates","followed_politicians"]'::jsonb,
  app_version TEXT NOT NULL DEFAULT '1.0.0',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  disabled_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS pdx_push_devices_platform_token_idx
  ON pdx_push_devices (platform, token);

CREATE INDEX IF NOT EXISTS pdx_push_devices_uid_idx
  ON pdx_push_devices (uid)
  WHERE uid IS NOT NULL AND disabled_at IS NULL;
