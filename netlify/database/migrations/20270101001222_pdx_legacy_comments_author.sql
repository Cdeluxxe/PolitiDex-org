-- Verified Firebase author of new evidence-room chat messages and politician comments.
-- Earlier guest messages keep a null author. This id is not returned by public reads.
ALTER TABLE pdx_legacy_comments ADD COLUMN IF NOT EXISTS author_uid TEXT;
