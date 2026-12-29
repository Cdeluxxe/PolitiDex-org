-- Correct audited Pipeline Two cards. Only unchanged Pipeline Two cards are affected.
WITH fixes(card_hash, politician_id, issue_key, old_stance, quote, old_summary, new_stance, new_summary) AS (VALUES
  ('53759307d43bab3b', 'johnny_olszewski', 'tariffs_prices', 'oppose', 'Small business owners are squeezed on the workforce side, too. Owners tell us the Trump tariffs forced them to take out loans and freeze hiring.', 'Johnny Olszewski, Jr. opposes tariffs that have forced small businesses to borrow money and stop hiring.', 'support', 'Johnny Olszewski, Jr. says tariffs are squeezing small businesses and forcing them to borrow money and stop hiring.'),
  ('b9161d8e763728ec', 'jayapal', 'private_prisons', 'oppose', 'It means hearing from the families of the 56 people who have died in for-profit immigration detention centers. This is a record number of deaths under this administration, because the administration has decided not to enforce any of the basic detention standards Congress put into place.', 'Pramila Jayapal opposes for-profit immigration detention centers.', 'support', 'Pramila Jayapal criticizes for-profit immigration detention centers where people have died and basic detention standards are not enforced.'),
  ('24b0c26eedefabc6', 'andy_biggs', 'e_verify', 'support', 'Ms. Carter, I have introduced legislation that would require E-Verify of anyone who attempts to get a CDL. I would encourage this Committee and the House and the Senate to pass that legislation. I come from Arizona. We have actually had E-Verify for 30 years. It has worked pretty well.', 'Andy Biggs wants to require employers to use E-Verify to check the work eligibility of commercial truck drivers.', 'support', 'Andy Biggs wants E-Verify required for anyone applying for a commercial driver''s license.')
), live AS (
UPDATE pdx_stated_positions s
SET stance = f.new_stance, text = f.new_summary, summary = f.new_summary, updated_at = now()
FROM fixes f
JOIN pdx_pipeline_two_intake i ON i.card_hash = f.card_hash
WHERE i.pipeline_label = 'pipeline_two'
  AND i.politician_id = f.politician_id AND i.issue_key = f.issue_key
  AND i.stance = f.old_stance AND i.quote = f.quote AND i.summary = f.old_summary
  AND s.id = i.stated_position_id
  AND s.pipeline_label = 'pipeline_two'
  AND s.politician_id = f.politician_id AND s.issue_key = f.issue_key
  AND s.status = 'active'
  AND s.stance = f.old_stance AND s.quote = f.quote
  AND s.text = f.old_summary
  AND (s.summary = f.old_summary OR s.summary IS NULL)
RETURNING i.card_hash
)
UPDATE pdx_pipeline_two_intake i
SET stance = f.new_stance, summary = f.new_summary, updated_at = now()
FROM fixes f
WHERE i.card_hash = f.card_hash
  AND i.pipeline_label = 'pipeline_two'
  AND i.politician_id = f.politician_id AND i.issue_key = f.issue_key
  AND i.stance = f.old_stance AND i.quote = f.quote AND i.summary = f.old_summary
  AND (i.card_hash IN (SELECT card_hash FROM live)
       OR (i.decision = 'review' AND i.stated_position_id IS NULL));
--> statement-breakpoint
-- Clear simple private conflicts that existed only because of the corrected directions.
UPDATE pdx_pipeline_two_intake i
SET conflict = NULL, updated_at = now()
FROM pdx_stated_positions s
JOIN pdx_pipeline_two_intake c ON c.stated_position_id = s.id
WHERE s.politician_id = i.politician_id AND s.issue_key = i.issue_key
  AND c.card_hash IN ('53759307d43bab3b','b9161d8e763728ec')
  AND c.stance = 'support' AND s.stance = 'support'
  AND s.status = 'active' AND s.pipeline_label = 'pipeline_two'
  AND i.pipeline_label = 'pipeline_two'
  AND i.conflict->>'type' = 'direction_conflict'
  AND i.stance = 'support'
  AND jsonb_array_length(COALESCE(i.conflict->'existing','[]'::jsonb)) = 1
  AND i.conflict->'existing'->0->>'kind' = 'pipeline_two'
  AND i.conflict->'existing'->0->>'stance' = 'oppose'
  AND i.conflict->'incoming'->>'stance' = 'support';
--> statement-breakpoint
-- Record any new private conflicts caused by the corrected directions.
UPDATE pdx_pipeline_two_intake i
SET conflict = jsonb_build_object(
  'type', 'direction_conflict',
  'existing', jsonb_build_array(jsonb_build_object(
    'kind', CASE WHEN s.pipeline_label = 'pipeline_two' THEN 'pipeline_two' ELSE 'pipeline' END,
    'personId', s.politician_id,
    'stance', s.stance,
    'quote', COALESCE(NULLIF(s.quote, ''), s.text, ''),
    'sourceUrl', s.source_url,
    'sourceLabel', s.source_label,
    'date', (SELECT p.source_date FROM pdx_pipeline_two_intake p WHERE p.stated_position_id = s.id ORDER BY p.id LIMIT 1)
  )),
  'incoming', jsonb_build_object(
    'kind', 'pipeline_two',
    'personId', i.politician_id,
    'stance', i.stance,
    'quote', i.quote,
    'sourceUrl', i.source_url,
    'sourceLabel', i.source_label,
    'date', i.source_date,
    'sourceLane', i.source_lane
  )
), updated_at = now()
FROM pdx_stated_positions s
WHERE s.politician_id = i.politician_id AND s.issue_key = i.issue_key
  AND s.status = 'active'
  AND i.pipeline_label = 'pipeline_two'
  AND i.decision IN ('review', 'published', 'attached')
  AND i.stance IN ('support', 'oppose', 'mixed')
  AND s.stance IN ('support', 'oppose', 'mixed')
  AND i.stance <> s.stance
  AND i.conflict IS NULL
  AND ((s.politician_id = 'johnny_olszewski' AND s.issue_key = 'tariffs_prices')
    OR (s.politician_id = 'jayapal' AND s.issue_key = 'private_prisons'))
  AND s.pipeline_label = 'pipeline_two' AND s.stance = 'support';
--> statement-breakpoint
-- Take misfiled cards off the public site and send them, with any supporting quotes, to review.
WITH fixes(card_hash, politician_id, issue_key, old_stance, quote, old_summary, reason) AS (VALUES
  ('83996239243a6bb1', 'darrell_issa', 'america_first_fp', 'support', 'Let''s make it clear: No treaty binds our country without consent. No court has power over the people who never agreed to submit to it. The United States did not consent to the ICC. The American people did not consent to the ICC. No foreign court, no matter how many treaties it points to, how vocal its proponents are, gets to make the decision on behalf of the American citizen, because, ultimately, the United States Constitution has not been amended.', 'Darrell Issa says the International Criminal Court has no authority over the United States without its consent.', 'No canonical issue covers rejecting the International Criminal Court''s jurisdiction over the United States; removed from public view for review.'),
  ('6d530a9f4d5066a7', 'cruz', 'government_shutdowns', 'support', 'I''ve introduced legislation called the Keep America Flying Act, bipartisan legislation that says essential employees, like TSA personnel, and air traffic controllers, and those Federal employees who are necessary to keep our planes flying in the air safely, will be paid regardless of the partisan games that either party plays.', 'Ted Cruz wants airport security staff and air traffic controllers to keep getting paid during government shutdowns.', 'No canonical issue covers paying essential federal employees during government shutdowns; removed from public view for review.')
), withdrawn AS (
UPDATE pdx_stated_positions s
SET status = 'withdrawn', updated_at = now()
FROM fixes f
JOIN pdx_pipeline_two_intake i ON i.card_hash = f.card_hash
WHERE i.pipeline_label = 'pipeline_two'
  AND i.decision = 'published'
  AND i.politician_id = f.politician_id AND i.issue_key = f.issue_key
  AND s.id = i.stated_position_id
  AND s.pipeline_label = 'pipeline_two'
  AND s.politician_id = f.politician_id AND s.issue_key = f.issue_key
  AND s.status = 'active'
  AND s.stance = f.old_stance AND s.quote = f.quote
  AND s.text = f.old_summary
  AND (s.summary = f.old_summary OR s.summary IS NULL)
RETURNING s.id, s.politician_id, s.issue_key, f.card_hash, f.reason
)
UPDATE pdx_pipeline_two_intake i
SET decision = 'review', review_status = 'pending',
    reasons = jsonb_build_array(w.reason), updated_at = now()
FROM withdrawn w
WHERE i.pipeline_label = 'pipeline_two'
  AND (i.card_hash = w.card_hash
       OR (i.politician_id = w.politician_id AND i.issue_key = w.issue_key
           AND i.decision = 'attached' AND i.review_status <> 'rejected'));
