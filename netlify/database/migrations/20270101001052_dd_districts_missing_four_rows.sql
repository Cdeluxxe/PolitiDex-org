-- ────────────────────────────────────────────────────────────────────────────
-- dd_districts — the rows for four boards the roster's Dec 2026 changeovers opened
-- ────────────────────────────────────────────────────────────────────────────
-- WHY. voice_residency, voice_takes, voice_take_likes and voice_poll_votes each
-- carry a foreign key on seat_key → dd_districts.district_id. Four federal
-- boards opened after the last dd_districts seed, each for a sitting member the
-- roster now names: California's 14th House district (Aisha Wahab), and the
-- U.S. Senate boards for Sherrod Brown (Ohio), Kevin Hern (Oklahoma) and
-- Darline Graham (South Carolina). Without a row, a signed Didit decision, a
-- comment, a like or a vote on one of those boards would fail at the foreign
-- key instead of landing.
--
-- WHAT IT CHANGES. Rows only — FOUR ROWS, NO NEW TABLE AND NO SCHEMA CHANGE.
-- The seat-key check already admits 'house' (number above zero) and
-- 'us-senate' (number 0), and the state check any two-letter code. Same shape
-- as the federal seed: <code>-house-<n>, and <code>-us-senate-<pid> for a
-- Senate board. ON CONFLICT DO NOTHING: a row that already exists keeps its
-- label.
--
-- It writes no residency, take, like or vote. No applied migration is edited.
INSERT INTO "dd_districts" ("district_id", "state", "seat_key", "district_number", "label") VALUES
	('ca-house-14', 'CA', 'house', 14, 'California · U.S. House District 14'),
	('oh-us-senate-sherrod_brown', 'OH', 'us-senate', 0, 'Ohio · U.S. Senate (Sherrod Brown)'),
	('ok-us-senate-kevin_hern', 'OK', 'us-senate', 0, 'Oklahoma · U.S. Senate (Kevin Hern)'),
	('sc-us-senate-darline_graham', 'SC', 'us-senate', 0, 'South Carolina · U.S. Senate (Darline Graham)')
ON CONFLICT ("district_id") DO NOTHING;
