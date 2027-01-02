-- Restore previously approved quotes whose cards were later recomputed in the wrong direction or withdrawn.
-- Guarded to the same quotes and existing cards recorded in migration 1218.
-- January 1 evening review triage: approve clear positions, reject quotes with no position,
-- and correct misdirected pipeline cards. Earlier decisions in PR #2062 and new judgment calls are untouched.
-- The queue was reconstructed from saved intake records. If an item's current state differs from
-- the reviewed state, that item is left unchanged and pending, and a warning names it.
-- Safe to rerun. A database without these intake rows is unchanged.
DO $migration$
DECLARE
  c jsonb;
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
  sid integer;
  result text;
  why text;
  previous text;
  marker constant text := '[January 1 evening triage] ';
BEGIN
  FOR c IN SELECT value FROM jsonb_array_elements($triage$[
 {
  "n": 76,
  "hash": "3648fb9d62ccb0db",
  "pid": "steve_cohen",
  "key": "pardon_power",
  "old": "support",
  "dir": "support",
  "quote": "We need to reform the pardon power and give less power to the President to give pardons.",
  "url": "https://www.govinfo.gov/content/pkg/CHRG-119hhrg63601/html/CHRG-119hhrg63601.htm",
  "action": "approve",
  "title": "Wants to limit the president's pardon power",
  "summary": "Steve Cohen wants to limit the president's pardon power.",
  "note": "Clear position in the politician’s own words.",
  "curated": false,
  "curatedDir": null,
  "existingDir": null,
  "existingUrl": null
 },
 {
  "n": 80,
  "hash": "c6d43d1d651c8323",
  "pid": "lujan",
  "key": "tariffs_growth",
  "old": "oppose",
  "dir": "oppose",
  "quote": "President Trump began by implementing sweeping tariffs that have closed off entire markets to American farmers, markets, and relationships that we spent decades building, driving down prices just as farmers across the country are headed to the field to harvest their crops.",
  "url": "https://www.govinfo.gov/content/pkg/CHRG-119shrg63764/html/CHRG-119shrg63764.htm",
  "action": "correct",
  "title": "Wants to protect American farmers from sweeping tariffs",
  "summary": "Ben Ray Luján wants to protect American farmers from sweeping tariffs.",
  "note": "Reapply earlier correction: seeking refunds of unlawful tariffs fits opposition to tariffs.",
  "curated": false,
  "curatedDir": null,
  "existingDir": "mixed",
  "existingUrl": "https://www.lujan.senate.gov/newsroom/press-releases/lujan-schumer-wyden-and-senate-democrats-demand-trump-return-money-stolen-from-consumers-through-tariff-tax/"
 },
 {
  "n": 113,
  "hash": "ad4fd7fdaad1b753",
  "pid": "blunt_rochester",
  "key": "cut_spending",
  "old": "oppose",
  "dir": "oppose",
  "quote": "Proposed NOAA budget cuts of over $1 billion which will undercut the agency's critical mission to support sustainable fisheries and give coastal communities the tools they need to thrive.",
  "url": "https://www.govinfo.gov/content/pkg/CHRG-119shrg64450/html/CHRG-119shrg64450.htm",
  "action": "correct",
  "title": "Wants to stop proposed cuts to NOAA's budget",
  "summary": "Lisa Blunt Rochester wants to stop proposed cuts to NOAA's budget.",
  "note": "Reapply earlier correction: criticizing the elimination of programs means opposing cuts.",
  "curated": false,
  "curatedDir": null,
  "existingDir": "support",
  "existingUrl": "https://www.bluntrochester.senate.gov/newsroom/newsletters/let-me-be-blunt-hes-out-of-pocket/"
 },
 {
  "n": 115,
  "hash": "f65e6319087989fb",
  "pid": "scott_fitzgerald",
  "key": "cut_spending",
  "old": "support",
  "dir": "support",
  "quote": "The inflation that we're feeling now is the result of government intervention and probably some reckless spending. Coronavirus didn't cause our supply chain issues. Shutting down the economy did",
  "url": "https://www.govinfo.gov/content/pkg/CHRG-117hhrg48832/html/CHRG-117hhrg48832.htm",
  "action": "approve",
  "title": "Wants to stop reckless government spending that he says contributes to inflation",
  "summary": "Scott Fitzgerald wants to stop reckless government spending that he says contributes to inflation.",
  "note": "Clear position in the politician’s own words.",
  "curated": false,
  "curatedDir": null,
  "existingDir": null,
  "existingUrl": null
 },
 {
  "n": 116,
  "hash": "d8078af20521b284",
  "pid": "durbin",
  "key": "econ_corp_account",
  "old": "support",
  "dir": "support",
  "quote": "The patent system is being manipulated and used by their attorneys to extend the patents' life to avoid competition, generics, and bringing down the cost.",
  "url": "https://www.govinfo.gov/content/pkg/CHRG-118shrg59430/html/CHRG-118shrg59430.htm",
  "action": "correct",
  "title": "Wants to stop drug companies from manipulating patents to block cheaper generic drugs",
  "summary": "Dick Durbin wants to stop drug companies from manipulating patents to block cheaper generic drugs.",
  "note": "Reapply earlier correction: repealing an antitrust exemption holds corporations accountable.",
  "curated": false,
  "curatedDir": null,
  "existingDir": "oppose",
  "existingUrl": "https://www.durbin.senate.gov/newsroom/press-releases/durbin-introduces-legislation-to-repeal-mlbs-100-year-old-antitrust-exemption"
 },
 {
  "n": 133,
  "hash": "ee4abbb55cc9cd69",
  "pid": "robert_latta",
  "key": "energy_production",
  "old": "support",
  "dir": "support",
  "quote": "The antifossil-fuel agenda does not stop at the State or local laws. Federal policies like the required phaseout of fossil fuel in Federal buildings could jeopardize our national security.",
  "url": "https://www.govinfo.gov/content/pkg/CHRG-119hhrg61790/html/CHRG-119hhrg61790.htm",
  "action": "correct",
  "title": "Wants to stop requiring federal buildings to phase out fossil fuels",
  "summary": "Robert E. Latta wants to stop requiring federal buildings to phase out fossil fuels.",
  "note": "Reapply earlier correction: citing the cost of limited gas pipeline capacity supports expanding energy supply.",
  "curated": false,
  "curatedDir": null,
  "existingDir": "oppose",
  "existingUrl": "https://www.govinfo.gov/content/pkg/CHRG-119hhrg64303/html/CHRG-119hhrg64303.htm"
 }
]$triage$::jsonb)
  LOOP
    SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = c->>'hash' FOR UPDATE;
    CONTINUE WHEN NOT FOUND;
    IF i.pipeline_label IS DISTINCT FROM 'pipeline_two'
       OR i.politician_id IS DISTINCT FROM c->>'pid'
       OR i.issue_key IS DISTINCT FROM c->>'key'
       OR i.source_lane IS DISTINCT FROM 'govinfo_hearing'
       OR i.quote IS DISTINCT FROM c->>'quote'
       OR i.source_url IS DISTINCT FROM c->>'url' THEN
      RAISE EXCEPTION 'Review card % changed since review; nothing updated', c->>'hash';
    END IF;
    IF strpos(COALESCE(i.review_note,''),marker)=1 THEN CONTINUE; END IF;

    SELECT * INTO s FROM pdx_stated_positions
      WHERE politician_id=i.politician_id AND issue_key=i.issue_key FOR UPDATE;
    sid := NULL; result := NULL; why := NULL; previous := '';

    IF i.decision='attached' AND i.reviewed_by='owner review triage' THEN
      IF c->>'action'='correct' THEN
        IF s.id IS NULL OR s.status<>'active' OR s.provenance<>'pipeline' OR s.pipeline_label IS NOT NULL
           OR s.stance IS DISTINCT FROM c->>'existingDir' OR s.source_url IS DISTINCT FROM c->>'existingUrl' THEN
          RAISE WARNING 'Restoration left % unchanged: existing card changed',i.card_hash;
          CONTINUE;
        END IF;
      ELSIF s.id IS NOT NULL AND s.status<>'withdrawn' THEN
        RAISE WARNING 'Restoration left % unchanged: an active card exists',i.card_hash;
        CONTINUE;
      END IF;
    END IF;

    IF NOT (
      (i.decision='review' AND i.review_status='pending')
      OR (i.decision='attached' AND i.review_status='approved' AND i.reviewed_by='owner review triage')
      OR ((c->>'n')::int IN (76,95,115) AND i.decision='attached')
    ) OR i.stance IS DISTINCT FROM c->>'old' THEN
      why := 'intake state changed';
    ELSIF c->>'action'='reject' THEN
      UPDATE pdx_pipeline_two_intake
         SET decision='rejected',review_status='rejected',
             review_note=marker || (c->>'note'),reviewed_by='owner review triage',
             reviewed_at=now(),updated_at=now()
       WHERE id=i.id;
      CONTINUE;
    ELSIF COALESCE(i.ground_truth,'') NOT IN ('',c->>'dir') THEN
      why := 'ground truth disagrees';
    ELSIF (c->>'curated')::boolean THEN
      IF c->>'curatedDir' IS NOT DISTINCT FROM c->>'dir' THEN
        result := 'attached';
      ELSE
        why := 'curated card disagrees';
      END IF;
    ELSIF c->>'action'='correct' THEN
      IF s.id IS NOT NULL AND s.status='active' AND s.provenance='pipeline'
         AND s.stance=c->>'existingDir' AND s.source_url=c->>'existingUrl' THEN
        previous := ' Previous card: ' || row_to_json(s)::text;
        IF (c->>'n')::int=1 THEN
          IF s.pipeline_label='pipeline_two' AND s.quote=i.quote THEN
            UPDATE pdx_stated_positions SET text=c->>'summary',summary=c->>'summary',updated_at=now()
              WHERE id=s.id RETURNING id INTO sid;
            result := 'published';
          ELSE why := 'Walkinshaw card changed'; END IF;
        ELSIF s.pipeline_label IS NULL THEN
          UPDATE pdx_stated_positions
             SET stance=c->>'dir',text=c->>'summary',summary=c->>'summary',
                 source_url=i.source_url,source_label=COALESCE(i.source_label,'Source'),
                 confidence=i.confidence,strength='strong',strong_count=1,weak_count=0,
                 rules_version='pipeline-two-v1',status='active',provenance='pipeline',
                 evidence='[]'::jsonb,consistency=NULL,text_kind=NULL,
                 pipeline_label='pipeline_two',source_lane=i.source_lane,quote=i.quote,
                 promoted_at=now(),updated_at=now()
           WHERE id=s.id RETURNING id INTO sid;
          result := 'published';
        ELSE why := 'existing card is not an earlier pipeline card';
        END IF;
      ELSIF (c->>'n')::int=82 AND s.id IS NOT NULL AND s.status='active'
            AND s.pipeline_label='pipeline_two' AND s.stance=c->>'dir' THEN
        result := 'attached';
      ELSIF s.id IS NOT NULL AND s.status='active' AND s.stance=c->>'dir'
            AND (c->>'n')::int NOT IN (1,43,68,116,147) THEN
        result := 'attached';
      ELSE
        why := 'existing card changed';
      END IF;
    ELSIF s.id IS NULL THEN
      result := 'insert';
    ELSIF s.status='active' AND s.stance=c->>'dir' THEN
      result := 'attached';
    ELSIF s.status='withdrawn' AND (c->>'n')::int IN (76,95,115) THEN
      UPDATE pdx_stated_positions
         SET stance=c->>'dir',text=c->>'summary',summary=c->>'summary',
             source_url=i.source_url,source_label=COALESCE(i.source_label,'Source'),
             confidence=i.confidence,strength='strong',strong_count=1,weak_count=0,
             rules_version='pipeline-two-v1',status='active',provenance='pipeline',
             evidence='[]'::jsonb,consistency=NULL,text_kind=NULL,
             pipeline_label='pipeline_two',source_lane=i.source_lane,quote=i.quote,
             promoted_at=now(),updated_at=now()
       WHERE id=s.id RETURNING id INTO sid;
      result := 'published';
    ELSE
      why := 'existing card disagrees or is withdrawn';
    END IF;

    IF why IS NOT NULL THEN
      RAISE WARNING 'Evening triage left review card % (%|%) unchanged: %',i.card_hash,i.politician_id,i.issue_key,why;
      CONTINUE;
    END IF;

    IF result='insert' THEN
      INSERT INTO pdx_stated_positions
        (politician_id,issue_key,stance,text,source_url,source_label,confidence,strength,
         strong_count,weak_count,rules_version,status,provenance,evidence,
         pipeline_label,source_lane,quote,summary)
      VALUES
        (i.politician_id,i.issue_key,c->>'dir',c->>'summary',i.source_url,COALESCE(i.source_label,'Source'),
         i.confidence,'strong',1,0,'pipeline-two-v1','active','pipeline','[]'::jsonb,
         'pipeline_two',i.source_lane,i.quote,c->>'summary')
      RETURNING id INTO sid;
      result := 'published';
    END IF;
    IF result='attached' AND NOT (c->>'curated')::boolean AND s.id IS NOT NULL THEN sid:=s.id; END IF;

    UPDATE pdx_pipeline_two_intake
       SET stance=c->>'dir',title=c->>'title',summary=c->>'summary',
           decision=result,review_status='approved',conflict=NULL,reasons='[]'::jsonb,
           gates=COALESCE(gates,'{}'::jsonb) || '{"summary":"pass","speaker":"pass"}'::jsonb,
           stated_position_id=sid,
           review_note=marker || (c->>'note') || previous,
           reviewed_by='owner review triage',reviewed_at=now(),updated_at=now()
     WHERE id=i.id;
  END LOOP;
END $migration$;
