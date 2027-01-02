-- Finish restoring the approved evidence: Scott Turner's approved hearing quote,
-- and the confidence of Trump's approved promise-lead quotes, which is required
-- for the supporting-evidence reader. Never overrides a manual rejection.
DO $migration$
DECLARE
 c jsonb := $data${"hash": "94278a07d13932c9", "quote": "So we have been working with the Department of Homeland Security and other Federal agency partners to make sure that those that are living inside of HUD-funded properties are indeed American citizens, that they are upholding the living conditions that they", "display": "So we have been working with the Department of Homeland Security and other Federal agency partners to make sure that those that are living inside of HUD-funded properties are indeed American citizens, that they are upholding the living conditions that they are supposed to be upholding for our people that live inside of those.", "url": "https://www.govinfo.gov/content/pkg/CHRG-119hhrg63860/html/CHRG-119hhrg63860.htm", "label": "GovInfo — House Committee on Financial Services, Oversight of the Department of Housing and Urban Development and the Federal Housing Administration, January 21, 2026", "date": "2026-01-21", "title": "Wants to restrict HUD-funded housing to American citizens", "summary": "Scott Turner wants to restrict HUD-funded housing to American citizens."}$data$::jsonb;
 i pdx_pipeline_two_intake%ROWTYPE;
 s pdx_stated_positions%ROWTYPE;
 sid integer;
 previous text := '';
 n integer;
 marker constant text := '[January 1 final restoration] ';
BEGIN
 UPDATE pdx_pipeline_two_intake
    SET confidence=.95,updated_at=now()
  WHERE politician_id='trump' AND issue_key='legal_immigration_limits'
    AND source_lane='promise_lead' AND pipeline_label='pipeline_two'
    AND decision IN ('attached','published') AND review_status='approved'
    AND reviewed_by='owner review triage'
    AND starts_with(COALESCE(review_note,''),'[January 1 approved judgment calls and restoration] ')
    AND confidence IS NULL;

 SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash=c->>'hash' FOR UPDATE;
 IF NOT FOUND THEN
   SELECT count(*) INTO n FROM pdx_pipeline_two_intake
    WHERE politician_id='scott_turner' AND pipeline_label='pipeline_two'
      AND (issue_key='immigrant_benefits' OR quote=c->>'quote');
   IF n=1 THEN
     SELECT * INTO i FROM pdx_pipeline_two_intake
      WHERE politician_id='scott_turner' AND pipeline_label='pipeline_two'
        AND (issue_key='immigrant_benefits' OR quote=c->>'quote') FOR UPDATE;
   ELSIF n>1 THEN
     RAISE WARNING 'Scott Turner restoration left unchanged: multiple intake rows';
     RETURN;
   END IF;
 END IF;
 SELECT * INTO s FROM pdx_stated_positions
  WHERE politician_id='scott_turner' AND issue_key='immigrant_benefits' FOR UPDATE;

 IF i.id IS NULL THEN
   -- Restore only in a database where the evening review was applied.
   IF NOT EXISTS (SELECT 1 FROM pdx_pipeline_two_intake
       WHERE reviewed_by='owner review triage'
         AND starts_with(COALESCE(review_note,''),'[January 1 approved judgment calls and restoration] ')) THEN
     RETURN;
   END IF;
   INSERT INTO pdx_pipeline_two_intake
     (card_hash,pipeline_label,source_lane,politician_id,issue_key,stance,quote,summary,title,
      source_url,source_label,source_date,confidence,decision,reasons,gates,speaker,review_status,batch)
   VALUES(c->>'hash','pipeline_two','govinfo_hearing','scott_turner','immigrant_benefits','oppose',
      c->>'quote',c->>'summary',c->>'title',c->>'url',c->>'label',c->>'date',.95,'review','[]'::jsonb,
      '{"summary":"pass","speaker":"pass","quote":"pass"}'::jsonb,
      '{"status":"match","speaker":"Secretary Turner.","how":"speaker label"}'::jsonb,'pending','2026-12-29-0013.json')
   RETURNING * INTO i;
 END IF;

 IF i.politician_id<>'scott_turner' OR i.pipeline_label<>'pipeline_two'
    OR i.issue_key<>'immigrant_benefits' OR i.source_url<>c->>'url'
    OR i.quote NOT IN (c->>'quote',c->>'display') THEN
   RAISE WARNING 'Scott Turner restoration left unchanged: intake content differs';
   RETURN;
 END IF;
 IF strpos(COALESCE(i.review_note,''),marker)=1 THEN RETURN; END IF;
 IF i.reviewed_by IS NOT NULL AND i.reviewed_by<>'owner review triage'
    AND (i.review_status='rejected' OR i.decision='rejected' OR i.reviewed_by<>'') THEN
   RAISE WARNING 'Scott Turner restoration left unchanged: reviewed by another curator';
   RETURN;
 END IF;
 IF i.review_status='rejected' AND i.reviewed_by='owner review triage' THEN
   RAISE WARNING 'Scott Turner restoration left unchanged: rejected by owner review';
   RETURN;
 END IF;
 IF COALESCE(i.ground_truth,'') NOT IN ('','support') THEN
   RAISE WARNING 'Scott Turner restoration left unchanged: ground truth disagrees';
   RETURN;
 END IF;

 IF s.id IS NULL THEN
   INSERT INTO pdx_stated_positions
    (politician_id,issue_key,stance,text,source_url,source_label,confidence,strength,
     strong_count,weak_count,rules_version,status,provenance,evidence,
     pipeline_label,source_lane,quote,summary)
   VALUES('scott_turner','immigrant_benefits','support',c->>'summary',c->>'url',c->>'label',.95,'strong',
     1,0,'pipeline-two-v1','active','pipeline','[]'::jsonb,'pipeline_two','govinfo_hearing',c->>'display',c->>'summary')
   RETURNING id INTO sid;
 ELSIF s.status='active' AND s.pipeline_label='pipeline_two' AND s.stance='support'
       AND s.source_url=c->>'url' THEN
   sid:=s.id;
 ELSIF s.provenance='pipeline' AND s.pipeline_label IS NULL THEN
   -- Preview had no served Scott Turner card on this topic. Preserve the legacy row in the review note.
   previous:=' Previous card: '||row_to_json(s)::text;
   UPDATE pdx_stated_positions SET stance='support',text=c->>'summary',summary=c->>'summary',
      source_url=c->>'url',source_label=c->>'label',confidence=.95,strength='strong',
      strong_count=1,weak_count=0,rules_version='pipeline-two-v1',status='active',
      evidence='[]'::jsonb,consistency=NULL,text_kind=NULL,pipeline_label='pipeline_two',
      source_lane='govinfo_hearing',quote=c->>'display',promoted_at=now(),updated_at=now()
    WHERE id=s.id RETURNING id INTO sid;
 ELSE
   RAISE WARNING 'Scott Turner restoration left unchanged: another protected card exists';
   RETURN;
 END IF;

 UPDATE pdx_pipeline_two_intake SET stance='support',title=c->>'title',summary=c->>'summary',
   confidence=COALESCE(confidence,.95),decision='published',review_status='approved',reasons='[]'::jsonb,
   stated_position_id=sid,
   review_note=marker||'Published the approved verbatim hearing quote. Previous intake decision: '||i.decision||'/'||i.review_status||'.'||previous,
   reviewed_by='owner review triage',reviewed_at=now(),updated_at=now()
 WHERE id=i.id;
END $migration$;
