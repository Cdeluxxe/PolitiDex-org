-- dd_districts — the rows for 25 federal boards opened for the 120th Congress
-- voice_residency, voice_takes, voice_take_likes and voice_poll_votes each
-- carry a foreign key to dd_districts.district_id. Without these rows, comments
-- and poll votes on the new boards would fail at that foreign key.
--
-- Rows only: eight House boards and seventeen Senate boards, no schema change.
-- Earlier boards keep their rows so existing conversations remain available.
-- ON CONFLICT DO NOTHING makes this safe to rerun and preserves existing labels.
INSERT INTO "dd_districts" ("district_id", "state", "seat_key", "district_number", "label") VALUES
	('al-us-senate-barry_moore', 'AL', 'us-senate', 0, 'Alabama · U.S. Senate (Barry Moore)'),
	('ak-us-senate-mary_peltola', 'AK', 'us-senate', 0, 'Alaska · U.S. Senate (Mary Peltola)'),
	('fl-house-20', 'FL', 'house', 20, 'Florida · U.S. House District 20'),
	('il-us-senate-juliana_stratton', 'IL', 'us-senate', 0, 'Illinois · U.S. Senate (Juliana Stratton)'),
	('ia-us-senate-josh_turek', 'IA', 'us-senate', 0, 'Iowa · U.S. Senate (Josh Turek)'),
	('ks-us-senate-adam_hamilton', 'KS', 'us-senate', 0, 'Kansas · U.S. Senate (Adam Hamilton)'),
	('ky-house-4', 'KY', 'house', 4, 'Kentucky · U.S. House District 4'),
	('ky-us-senate-andy_barr', 'KY', 'us-senate', 0, 'Kentucky · U.S. Senate (Andy Barr)'),
	('la-us-senate-julia_letlow', 'LA', 'us-senate', 0, 'Louisiana · U.S. Senate (Julia Letlow)'),
	('me-us-senate-troy_jackson', 'ME', 'us-senate', 0, 'Maine · U.S. Senate (Troy D. Jackson)'),
	('mi-us-senate-abdul_el_sayed', 'MI', 'us-senate', 0, 'Michigan · U.S. Senate (Abdul El-Sayed)'),
	('mn-us-senate-peggy_flanagan', 'MN', 'us-senate', 0, 'Minnesota · U.S. Senate (Peggy Flanagan)'),
	('ms-us-senate-scott_colom', 'MS', 'us-senate', 0, 'Mississippi · U.S. Senate (Scott Colom)'),
	('mt-us-senate-kurt_alme', 'MT', 'us-senate', 0, 'Montana · U.S. Senate (Kurt Alme)'),
	('nh-us-senate-chris_pappas', 'NH', 'us-senate', 0, 'New Hampshire · U.S. Senate (Chris Pappas)'),
	('ny-house-9', 'NY', 'house', 9, 'New York · U.S. House District 9'),
	('nc-house-9', 'NC', 'house', 9, 'North Carolina · U.S. House District 9'),
	('nc-us-senate-roy_cooper', 'NC', 'us-senate', 0, 'North Carolina · U.S. Senate (Roy Cooper)'),
	('sc-us-senate-annie_andrews', 'SC', 'us-senate', 0, 'South Carolina · U.S. Senate (Annie Andrews)'),
	('tx-house-11', 'TX', 'house', 11, 'Texas · U.S. House District 11'),
	('tx-house-23', 'TX', 'house', 23, 'Texas · U.S. House District 23'),
	('tx-house-35', 'TX', 'house', 35, 'Texas · U.S. House District 35'),
	('tx-us-senate-james_talarico', 'TX', 'us-senate', 0, 'Texas · U.S. Senate (James Talarico)'),
	('wa-house-1', 'WA', 'house', 1, 'Washington · U.S. House District 1'),
	('wy-us-senate-harriet_hageman', 'WY', 'us-senate', 0, 'Wyoming · U.S. Senate (Harriet M. Hageman)')
ON CONFLICT ("district_id") DO NOTHING;
