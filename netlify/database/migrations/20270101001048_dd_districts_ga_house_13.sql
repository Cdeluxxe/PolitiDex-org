-- ────────────────────────────────────────────────────────────────────────────
-- dd_districts — the row for Georgia's 13th Congressional District board
-- ────────────────────────────────────────────────────────────────────────────
-- WHY. voice_residency, voice_takes, voice_take_likes and voice_poll_votes each
-- carry a foreign key on seat_key → dd_districts.district_id. The roster now
-- names Everton Blair Jr. as the sitting member for GA-13, and
-- scripts/gen-district-boards.mjs opens its board (/district/ga-cd-13, seat
-- ga-house-13) with the composer, the poll and the Didit residency check.
-- Without a row, a signed Didit decision, a comment, a like or a vote on that
-- board would fail at the foreign key instead of landing.
--
-- WHAT IT CHANGES. Rows only — ONE ROW, NO NEW TABLE AND NO SCHEMA CHANGE. The
-- seat-key check already admits 'house' (number above zero) and the state check
-- any two-letter code. ON CONFLICT DO NOTHING: a row that already exists keeps
-- its label.
--
-- It writes no residency, take, like or vote. No applied migration is edited.
INSERT INTO "dd_districts" ("district_id", "state", "seat_key", "district_number", "label") VALUES
	('ga-house-13', 'GA', 'house', 13, 'Georgia · U.S. House District 13')
ON CONFLICT ("district_id") DO NOTHING;
