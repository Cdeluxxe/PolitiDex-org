-- Publish three GovInfo hearing cards approved by the owner on Jan. 1, 2027.
-- Batch 2027-01-01-1002. Al Green's congress_pay direction is corrected to
-- support, which on this issue means freezing, limiting or withholding pay.
-- Garbarino's old gov_services card only denied an accusation about Medicaid;
-- replace that row with his TSA passenger security fee card. Its old Evidence
-- Locker item is hidden in db/evidence-locker-review.json.
-- Guarded to the recorded cards; never overwrites another existing card.
-- Safe to rerun. A fresh database without these intake records is unchanged.
DO $$
DECLARE
  c record;
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
  sid integer;
  note text;
BEGIN
  PERFORM 1 FROM pdx_pipeline_two_intake
   WHERE card_hash IN ('872222ce3c244694','0bbafc2dd38dd89d','1cf3691f93fb3d6b')
   ORDER BY id FOR UPDATE;

  FOR c IN
    SELECT * FROM (VALUES
      ('872222ce3c244694', 'george_whitesides', 'federal_workforce_cuts', 'oppose', 'oppose', 'And I think we as a Committee have a strong interest in a workforce that is supported, that feels able to conduct its mission, and that is not running scared.', 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg58904/html/CHRG-119hhrg58904.htm', 'Opposes cuts that leave NASA''s workforce running scared', 'George Whitesides opposes cuts that leave NASA''s workforce running scared.'),
      ('0bbafc2dd38dd89d', 'al_green', 'congress_pay', 'oppose', 'support', 'I just believe that if there is going to be a shutdown and if the TSA workers are not paid or any Federal workers are not paid, I don''t think Congress should be paid.', 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg64505/html/CHRG-119hhrg64505.htm', 'No pay for Congress when federal workers go unpaid in a shutdown', 'Al Green says Congress should not be paid during a shutdown when federal workers are unpaid.'),
      ('1cf3691f93fb3d6b', 'garbarino', 'gov_services', 'support', 'support', 'Congress must restore the passenger security fee to its original intent and fund the next generation of screening technology that protects our people in the skies.', 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg64505/html/CHRG-119hhrg64505.htm', 'Restore the passenger security fee to fund aviation screening technology', 'Andrew Garbarino wants to restore the passenger security fee to fund aviation screening technology.')
    ) AS v(card_hash, pid, issue_key, old_stance, new_stance, quote, source_url, title, summary)
  LOOP
    SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = c.card_hash;
    CONTINUE WHEN NOT FOUND;

    SELECT * INTO s FROM pdx_stated_positions
     WHERE politician_id = c.pid AND issue_key = c.issue_key FOR UPDATE;

    -- Already applied: leave the published card and its review record alone.
    IF i.decision = 'published' AND i.review_status = 'approved'
       AND i.stated_position_id = s.id AND i.stance = c.new_stance
       AND s.status = 'active' AND s.pipeline_label = 'pipeline_two'
       AND s.stance = c.new_stance AND s.quote = c.quote
       AND s.source_url = c.source_url THEN
      CONTINUE;
    END IF;

    IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> c.pid
       OR i.issue_key <> c.issue_key OR i.source_lane <> 'govinfo_hearing'
       OR i.quote <> c.quote OR i.source_url <> c.source_url
       OR i.decision <> 'review' OR i.review_status <> 'pending'
       OR i.stated_position_id IS NOT NULL
       OR COALESCE(i.stance, '') NOT IN (c.old_stance, c.new_stance)
       OR (COALESCE(i.ground_truth, '') <> '' AND i.ground_truth <> c.new_stance) THEN
      RAISE EXCEPTION 'Hearing card % changed since approval; nothing published', c.card_hash;
    END IF;

    note := 'Approved by the owner on Jan. 1, 2027; published with the approved title by migration 20270101001173.';

    IF c.pid = 'garbarino' THEN
      IF s.id IS NULL OR s.status <> 'active' OR s.provenance <> 'pipeline'
         OR s.pipeline_label IS NOT NULL OR s.stance <> 'oppose'
         OR NOT (COALESCE(s.evidence, '[]'::jsonb) @> '["garbarino/gov_services/d0e623adaf3695bb.json"]'::jsonb)
         OR s.source_url <> 'https://garbarino.house.gov/media/press-releases/garbarino-hosts-thousands-constituents-during-telephone-town-hall' THEN
        RAISE EXCEPTION 'Garbarino government services card changed since approval; nothing published';
      END IF;

      -- Close any intake record that still ties the withdrawn quote to this card.
      UPDATE pdx_pipeline_two_intake o
         SET decision = 'rejected', review_status = 'rejected',
             stated_position_id = NULL, conflict = NULL,
             review_note = 'Withdrawn misfiled government services card garbarino/gov_services/d0e623adaf3695bb.json; the source does not state a Medicaid position.',
             reviewed_by = 'owner approval', reviewed_at = now(), updated_at = now()
       WHERE o.pipeline_label = 'pipeline_two'
         AND o.politician_id = 'garbarino' AND o.issue_key = 'gov_services'
         AND o.card_hash <> c.card_hash
         AND o.source_url = s.source_url
         AND strpos(o.quote, 'You may have seen commercials or social media posts claiming that I voted to cut Medicaid.') > 0;

      note := note || ' Withdrew misfiled legacy card garbarino/gov_services/d0e623adaf3695bb.json'
              || ' (oppose, ' || s.source_url || ', promoted ' || COALESCE(s.promoted_at::text, '') || ').';

      -- One row per politician and issue. Replace every content field so no
      -- evidence or consistency data from the withdrawn card carries over.
      UPDATE pdx_stated_positions
         SET stance = c.new_stance, text = c.summary,
             source_url = i.source_url, source_label = COALESCE(i.source_label, 'Source'),
             confidence = i.confidence, strength = 'strong', strong_count = 1, weak_count = 0,
             rules_version = 'pipeline-two-v1', status = 'active', provenance = 'pipeline',
             evidence = '[]'::jsonb, consistency = NULL, text_kind = NULL,
             pipeline_label = 'pipeline_two', source_lane = i.source_lane,
             quote = i.quote, summary = c.summary,
             promoted_at = now(), updated_at = now()
       WHERE id = s.id
       RETURNING id INTO sid;
    ELSE
      IF s.id IS NOT NULL THEN
        RAISE EXCEPTION 'An existing card covers %|%; nothing published', c.pid, c.issue_key;
      END IF;
      INSERT INTO pdx_stated_positions
        (politician_id, issue_key, stance, text, source_url, source_label, confidence, strength,
         strong_count, weak_count, rules_version, status, provenance, evidence,
         pipeline_label, source_lane, quote, summary)
      VALUES
        (c.pid, c.issue_key, c.new_stance, c.summary, i.source_url, COALESCE(i.source_label, 'Source'),
         i.confidence, 'strong', 1, 0, 'pipeline-two-v1', 'active', 'pipeline', '[]'::jsonb,
         'pipeline_two', i.source_lane, i.quote, c.summary)
      RETURNING id INTO sid;
      IF c.pid = 'al_green' THEN
        note := note || ' Corrected direction from oppose to support: congress_pay support means freezing, limiting or withholding congressional pay.';
      END IF;
    END IF;

    UPDATE pdx_pipeline_two_intake
       SET stance = c.new_stance, title = c.title, summary = c.summary,
           decision = 'published', review_status = 'approved',
           reasons = '[]'::jsonb, conflict = NULL,
           gates = COALESCE(gates, '{}'::jsonb) || '{"summary":"pass"}'::jsonb
                   || CASE WHEN c.pid = 'garbarino' THEN '{"dedupe":"pass"}'::jsonb ELSE '{}'::jsonb END,
           stated_position_id = sid, review_note = note,
           reviewed_by = 'owner approval', reviewed_at = now(), updated_at = now()
     WHERE id = i.id;
  END LOOP;
END $$;
