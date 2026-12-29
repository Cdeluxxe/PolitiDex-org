-- Pipeline Two: attach agreeing quotes to an existing card as supporting evidence,
-- and keep a private structured record when two verified statements disagree.
ALTER TABLE "pdx_pipeline_two_intake" DROP CONSTRAINT "pdx_pipeline_two_intake_decision_check";
--> statement-breakpoint
ALTER TABLE "pdx_pipeline_two_intake" ADD CONSTRAINT "pdx_pipeline_two_intake_decision_check"
  CHECK ("decision" in ('published', 'attached', 'review', 'rejected', 'duplicate'));
--> statement-breakpoint
ALTER TABLE "pdx_pipeline_two_intake" ADD COLUMN "conflict" jsonb;
--> statement-breakpoint
CREATE INDEX "pdx_pipeline_two_intake_conflict_idx" ON "pdx_pipeline_two_intake" ("id") WHERE "conflict" IS NOT NULL;
--> statement-breakpoint
UPDATE pdx_pipeline_two_intake i
SET conflict = jsonb_build_object(
  'type', 'direction_conflict',
  'issueKey', i.issue_key,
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
  AND i.decision IN ('review', 'published')
  AND i.stance IN ('support', 'oppose', 'mixed')
  AND s.stance IN ('support', 'oppose', 'mixed')
  AND i.stance <> s.stance
  AND i.conflict IS NULL;
--> statement-breakpoint
-- Cards logged as published that hit an existing row were never published.
-- Put those cards into the review queue.
UPDATE pdx_pipeline_two_intake i
SET decision = 'review',
    review_status = 'pending',
    reasons = jsonb_build_array(CASE WHEN s.status = 'withdrawn'
      THEN 'a withdrawn card already covers ' || i.politician_id || '|' || i.issue_key || '; not published over it'
      WHEN s.stance = i.stance
      THEN 'a live pipeline card already covers ' || i.politician_id || '|' || i.issue_key || ' from another source; not overwritten'
      ELSE 'an existing database card already covers ' || i.politician_id || '|' || i.issue_key || '; not published over it' END),
    updated_at = now()
FROM pdx_stated_positions s
WHERE s.politician_id = i.politician_id AND s.issue_key = i.issue_key
  AND i.pipeline_label = 'pipeline_two'
  AND i.decision = 'published'
  AND i.stated_position_id IS NULL;
