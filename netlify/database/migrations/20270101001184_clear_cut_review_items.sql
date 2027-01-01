-- Apply the clear-cut January 1 admin review recommendations.
-- Guarded to the recorded intake rows and the cards they conflict with.
-- Safe to rerun. A database without these intake rows is unchanged.
-- A row that no longer matches the recorded state stops the migration.


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '25428c4b0a8cb3a5' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'dan_goldman'
     OR i.issue_key <> 'deportations' OR i.quote <> 'You are going after people who actually are going through the lawful process you say they should, but just because Donald Trump and Stephen Miller need to bump up their numbers because they cannot do a good enough job in actually finding convicted criminals, you are going after moms, dads, separating parents from children.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg60813/html/CHRG-119hhrg60813.htm' THEN
    RAISE EXCEPTION 'Review card 25428c4b0a8cb3a5 changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'dan_goldman' AND issue_key = 'deportations' FOR UPDATE;

  IF i.decision = 'attached' AND i.stance = 'oppose' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'oppose' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'oppose' THEN
    RAISE EXCEPTION 'Review card 25428c4b0a8cb3a5 is no longer a pending review card; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'support' THEN
    RAISE EXCEPTION 'Existing card for dan_goldman|deportations changed since review; nothing updated';
  END IF;

  UPDATE pdx_stated_positions
     SET stance = 'oppose', updated_at = now()
   WHERE id = s.id;

  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb,
         review_note = 'Corrected the existing deportations card to oppose, then attached this quote. The earlier press-release headline is about protecting unaccompanied immigrant children, not supporting deportations.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '9448cc573d0659f1' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'harriet_hageman'
     OR i.issue_key <> 'sanctuary_cities' OR i.quote <> 'It is ridiculous for these sanctuary jurisdictions to profit from the legal immigration system while aiding illegal immigration.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63054/html/CHRG-119hhrg63054.htm' THEN
    RAISE EXCEPTION 'Review card 9448cc573d0659f1 changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'harriet_hageman' AND issue_key = 'sanctuary_cities' FOR UPDATE;

  IF i.decision = 'attached' AND i.stance = 'support' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'support' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card 9448cc573d0659f1 is no longer a pending review card; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'oppose' THEN
    RAISE EXCEPTION 'Existing card for harriet_hageman|sanctuary_cities changed since review; nothing updated';
  END IF;

  UPDATE pdx_stated_positions
     SET stance = 'support', updated_at = now()
   WHERE id = s.id;

  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb,
         review_note = 'Corrected the existing sanctuary-cities card to support, then attached this quote. Support on End Sanctuary Cities means ending sanctuary policies.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'd79e85a8aa0cb268' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'tom_mcclintock'
     OR i.issue_key <> 'sanctuary_cities' OR i.quote <> 'This Subcommittee has become increasingly concerned with so-called sanctuary policies in which local or State law enforcement simply refuses to transfer illegal aliens who are already in their custody to Federal authorities for deportation, or at the very least, notify Federal authorities about a criminal''s release.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63756/html/CHRG-119hhrg63756.htm' THEN
    RAISE EXCEPTION 'Review card d79e85a8aa0cb268 changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'tom_mcclintock' AND issue_key = 'sanctuary_cities' FOR UPDATE;

  IF i.decision = 'attached' AND i.stance = 'support' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'support' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card d79e85a8aa0cb268 is no longer a pending review card; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'oppose' THEN
    RAISE EXCEPTION 'Existing card for tom_mcclintock|sanctuary_cities changed since review; nothing updated';
  END IF;

  UPDATE pdx_stated_positions
     SET stance = 'support', updated_at = now()
   WHERE id = s.id;

  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb,
         review_note = 'Corrected the existing sanctuary-cities card to support, then attached this quote. Both records favor ending sanctuary policies.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'c6d43d1d651c8323' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'lujan'
     OR i.issue_key <> 'tariffs_growth' OR i.quote <> 'President Trump began by implementing sweeping tariffs that have closed off entire markets to American farmers, markets, and relationships that we spent decades building, driving down prices just as farmers across the country are headed to the field to harvest their crops.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119shrg63764/html/CHRG-119shrg63764.htm' THEN
    RAISE EXCEPTION 'Review card c6d43d1d651c8323 changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'lujan' AND issue_key = 'tariffs_growth' FOR UPDATE;

  IF i.decision = 'attached' AND i.stance = 'oppose' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'oppose' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'oppose' THEN
    RAISE EXCEPTION 'Review card c6d43d1d651c8323 is no longer a pending review card; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'mixed' THEN
    RAISE EXCEPTION 'Existing card for lujan|tariffs_growth changed since review; nothing updated';
  END IF;

  UPDATE pdx_stated_positions
     SET stance = 'oppose', updated_at = now()
   WHERE id = s.id;

  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb,
         review_note = 'Corrected the existing mixed tariffs card to oppose, then attached this quote.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'a1ef38ebf0431c37' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'schmitt'
     OR i.issue_key <> 'free_speech' OR i.quote <> 'You do not get to outsource that censorship to universities or social media companies, which is exactly what was happening, and go so far as to actually create--and I would challenge anybody in this committee if they raise the objection to this--literally a disinformation governance board in the United States of America.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119shrg63603/html/CHRG-119shrg63603.htm' THEN
    RAISE EXCEPTION 'Review card a1ef38ebf0431c37 changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'schmitt' AND issue_key = 'free_speech' FOR UPDATE;

  IF i.decision = 'attached' AND i.stance = 'support' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'support' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card a1ef38ebf0431c37 is no longer a pending review card; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'mixed' THEN
    RAISE EXCEPTION 'Existing card for schmitt|free_speech changed since review; nothing updated';
  END IF;

  UPDATE pdx_stated_positions
     SET stance = 'support', updated_at = now()
   WHERE id = s.id;

  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb,
         review_note = 'Corrected the existing mixed free-speech card to support, then attached this quote.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '4ad64f861dd54602' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'aoc'
     OR i.issue_key <> 'healthcare' OR i.quote <> 'I would like to urge my colleagues to support this commonsense, bipartisan effort to reauthorize Healthy Start.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg61475/html/CHRG-119hhrg61475.htm' THEN
    RAISE EXCEPTION 'Review card 4ad64f861dd54602 changed since review; nothing updated';
  END IF;

  IF i.decision = 'attached' AND i.stance = 'support' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card 4ad64f861dd54602 is no longer a pending review card; nothing attached';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb,
         review_note = 'Attached to the curated healthcare card after its direction was corrected to support. The earlier oppose label recorded a no vote against healthcare cuts.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'dc54ac26564dae90' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'gallego'
     OR i.issue_key <> 'disaster_resilience' OR i.quote <> 'there are pressing needs, and that''s why I introduced the North Rim Kaibab National Forest Restoration Act last year, and I want to keep pushing forward.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119shrg63886/html/CHRG-119shrg63886.htm' THEN
    RAISE EXCEPTION 'Review card dc54ac26564dae90 changed since review; nothing updated';
  END IF;

  IF i.decision = 'attached' AND i.stance = 'support' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card dc54ac26564dae90 is no longer a pending review card; nothing attached';
  END IF;
  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'gallego' AND issue_key = 'disaster_resilience' FOR UPDATE;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'support' THEN
    RAISE EXCEPTION 'Existing card for gallego|disaster_resilience is not the expected support card; nothing attached';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb,
         review_note = 'Attached as supporting evidence. The current public card is support, matching this quote.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'b800c4060c6fc510' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'gallego'
     OR i.issue_key <> 'disaster_resilience' OR i.quote <> 'We should support reforms that explicitly preserve fire management assistance grants, straighten post fire mitigation, and improve eligibility for drought and heat related impacts.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119shrg64122/html/CHRG-119shrg64122.htm' THEN
    RAISE EXCEPTION 'Review card b800c4060c6fc510 changed since review; nothing updated';
  END IF;

  IF i.decision = 'attached' AND i.stance = 'support' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card b800c4060c6fc510 is no longer a pending review card; nothing attached';
  END IF;
  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'gallego' AND issue_key = 'disaster_resilience' FOR UPDATE;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'support' THEN
    RAISE EXCEPTION 'Existing card for gallego|disaster_resilience is not the expected support card; nothing attached';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb,
         review_note = 'Attached as supporting evidence. The current public card is support, matching this quote.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '3731c1643dd755ce' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'aoc'
     OR i.issue_key <> 'healthcare' OR i.quote <> 'We should not entertain a bailout of these corporations as healthcare is being denied to everyday Americans, as SNAP and food assistance is being denied to everyday Americans, precipitating some of the very mental crises that people are turning to AI chatbots to try to resolve in themselves.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg61999/html/CHRG-119hhrg61999.htm' THEN
    RAISE EXCEPTION 'Review card 3731c1643dd755ce changed since review; nothing updated';
  END IF;

  IF i.decision = 'attached' AND i.stance = 'support' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card 3731c1643dd755ce is no longer a pending review card; nothing attached';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb,
         review_note = 'Attached to the curated healthcare card after its direction was corrected to support. The earlier oppose label recorded a no vote against healthcare cuts.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'ad4fd7fdaad1b753' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'blunt_rochester'
     OR i.issue_key <> 'cut_spending' OR i.quote <> 'Proposed NOAA budget cuts of over $1 billion which will undercut the agency''s critical mission to support sustainable fisheries and give coastal communities the tools they need to thrive.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119shrg64450/html/CHRG-119shrg64450.htm' THEN
    RAISE EXCEPTION 'Review card ad4fd7fdaad1b753 changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'blunt_rochester' AND issue_key = 'cut_spending' FOR UPDATE;

  IF i.decision = 'attached' AND i.stance = 'oppose' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'oppose' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'oppose' THEN
    RAISE EXCEPTION 'Review card ad4fd7fdaad1b753 is no longer a pending review card; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'support' THEN
    RAISE EXCEPTION 'Existing card for blunt_rochester|cut_spending changed since review; nothing updated';
  END IF;

  UPDATE pdx_stated_positions
     SET stance = 'oppose', updated_at = now()
   WHERE id = s.id;

  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb,
         review_note = 'Corrected the existing card to oppose, then attached this quote. Both quotes criticize cutting federal programs.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '93a38abed2917ea6' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'cantwell'
     OR i.issue_key <> 'tariffs_growth' OR i.quote <> 'I don''t like the tariffs because I don''t like the tariffs being charged on fisheries, and I don''t know, maybe somebody might want to comment about that.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119shrg64450/html/CHRG-119shrg64450.htm' THEN
    RAISE EXCEPTION 'Review card 93a38abed2917ea6 changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'cantwell' AND issue_key = 'tariffs_growth' FOR UPDATE;

  IF i.decision = 'attached' AND i.stance = 'oppose' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'oppose' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'oppose' THEN
    RAISE EXCEPTION 'Review card 93a38abed2917ea6 is no longer a pending review card; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'mixed' THEN
    RAISE EXCEPTION 'Existing card for cantwell|tariffs_growth changed since review; nothing updated';
  END IF;

  UPDATE pdx_stated_positions
     SET stance = 'oppose', updated_at = now()
   WHERE id = s.id;

  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb,
         review_note = 'Corrected the existing mixed tariffs card to oppose, then attached this quote.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'd8078af20521b284' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'durbin'
     OR i.issue_key <> 'econ_corp_account' OR i.quote <> 'The patent system is being manipulated and used by their attorneys to extend the patents'' life to avoid competition, generics, and bringing down the cost.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-118shrg59430/html/CHRG-118shrg59430.htm' THEN
    RAISE EXCEPTION 'Review card d8078af20521b284 changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'durbin' AND issue_key = 'econ_corp_account' FOR UPDATE;

  IF i.decision = 'attached' AND i.stance = 'support' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'support' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card d8078af20521b284 is no longer a pending review card; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'oppose' THEN
    RAISE EXCEPTION 'Existing card for durbin|econ_corp_account changed since review; nothing updated';
  END IF;

  UPDATE pdx_stated_positions
     SET stance = 'support', updated_at = now()
   WHERE id = s.id;

  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb,
         review_note = 'Corrected the existing card to support, then attached this quote. Both records hold corporations accountable.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
  sid integer;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '615e7d67e02837cf' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'walberg'
     OR i.issue_key <> 'public_schools' OR i.quote <> 'Since you were sworn in on March 3d, you have made it your mission to address the glaring problems you inherited from your predecessor, and begin to process the process of right sizing the Department of Education, so we can return education to the states.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63055/html/CHRG-119hhrg63055.htm' THEN
    RAISE EXCEPTION 'Review card 615e7d67e02837cf changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'walberg' AND issue_key = 'public_schools' FOR UPDATE;

  IF i.decision = 'published' AND i.stance = 'oppose' AND s.id IS NOT NULL
     AND s.status = 'active' AND s.pipeline_label = 'pipeline_two' AND s.stance = 'oppose'
     AND s.quote = i.quote THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card 615e7d67e02837cf is no longer pending; nothing replaced';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'support' THEN
    RAISE EXCEPTION 'Existing card for walberg|public_schools changed since review; nothing replaced';
  END IF;

  UPDATE pdx_stated_positions
     SET stance = 'oppose', text = 'Tim Walberg opposes a large federal role in public schools and supports returning education to the states.', summary = 'Tim Walberg opposes a large federal role in public schools and supports returning education to the states.',
         source_url = i.source_url, source_label = COALESCE(i.source_label, 'Source'),
         confidence = i.confidence, strength = 'strong', strong_count = 1, weak_count = 0,
         rules_version = 'pipeline-two-v1', status = 'active', provenance = 'pipeline',
         evidence = '[]'::jsonb, consistency = NULL, text_kind = NULL,
         pipeline_label = 'pipeline_two', source_lane = i.source_lane,
         quote = i.quote, promoted_at = now(), updated_at = now()
   WHERE id = s.id
   RETURNING id INTO sid;

  UPDATE pdx_pipeline_two_intake
     SET stance = 'oppose', title = 'Opposes a large federal role in public schools and supports returning education to the states', summary = 'Tim Walberg opposes a large federal role in public schools and supports returning education to the states.',
         decision = 'published', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb, stated_position_id = sid,
         review_note = 'Replaced the existing public-schools card, whose sentence about AI training for teachers did not state a position, with this oppose card after fixing the title.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '0e004a3b63a5ae01' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'suzanne_bonamici'
     OR i.issue_key <> 'public_schools' OR i.quote <> 'As my time expires, Madam Secretary, what they show is that we need to have investments to help our low- income students succeed, and you are cutting those investments. I ran for Congress because I wanted to make public education better, but not just for a few, not just those who are worthy of private dollars, and not just those in wealthy neighborhoods, but every single student.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63055/html/CHRG-119hhrg63055.htm' THEN
    RAISE EXCEPTION 'Review card 0e004a3b63a5ae01 changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'suzanne_bonamici' AND issue_key = 'public_schools' FOR UPDATE;

  IF i.decision = 'attached' AND i.stance = 'support' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'support' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card 0e004a3b63a5ae01 is no longer a pending review card; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'mixed' THEN
    RAISE EXCEPTION 'Existing card for suzanne_bonamici|public_schools changed since review; nothing updated';
  END IF;

  UPDATE pdx_stated_positions
     SET stance = 'support', updated_at = now()
   WHERE id = s.id;

  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb,
         review_note = 'Corrected the existing mixed public-schools card to support, then attached this quote.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'da2f24e123eb1da7' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'bobby_scott'
     OR i.issue_key <> 'cut_spending' OR i.quote <> 'Regrettably, this proposed budget does not signal a path to success for America''s students and families, that is why I am urging you to reverse course, and I call on my colleagues on the other side of the aisle to critically review this proposal, and reject it.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63055/html/CHRG-119hhrg63055.htm' THEN
    RAISE EXCEPTION 'Review card da2f24e123eb1da7 changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'bobby_scott' AND issue_key = 'cut_spending' FOR UPDATE;

  IF i.decision = 'attached' AND i.stance = 'oppose' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'oppose' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'oppose' THEN
    RAISE EXCEPTION 'Review card da2f24e123eb1da7 is no longer a pending review card; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'support' THEN
    RAISE EXCEPTION 'Existing card for bobby_scott|cut_spending changed since review; nothing updated';
  END IF;

  UPDATE pdx_stated_positions
     SET stance = 'oppose', updated_at = now()
   WHERE id = s.id;

  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb,
         review_note = 'Corrected the existing card to oppose, then attached this quote. The earlier sentence only advertised a spending package.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'e3dd716f96ab68fb' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'ayanna_pressley'
     OR i.issue_key <> 'privacy_rights' OR i.quote <> 'Instead, your Agency has chosen to weaken enforcement while simultaneously defending policies that limit access to data that communities need to combat gun violence. This is bad public policy.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63745/html/CHRG-119hhrg63745.htm' THEN
    RAISE EXCEPTION 'Review card e3dd716f96ab68fb changed since review; nothing updated';
  END IF;

  IF i.decision = 'rejected' AND i.review_status = 'rejected' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card e3dd716f96ab68fb is no longer pending; nothing updated';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET decision = 'rejected', review_status = 'rejected', conflict = NULL,
         review_note = 'Rejected for privacy rights: the quote calls for public release of gun-violence data and does not oppose privacy protections.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'e9585f36ae0715fc' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'blumenthal'
     OR i.issue_key <> 'union_rights' OR i.quote <> 'I stand with these workers and urge Boeing and the IAM to come together to negotiate in good faith to reach a fair agreement that addresses the workers'' concerns.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-118shrg57033/html/CHRG-118shrg57033.htm' THEN
    RAISE EXCEPTION 'Review card e9585f36ae0715fc changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'blumenthal' AND issue_key = 'union_rights' FOR UPDATE;

  IF i.decision = 'attached' AND i.stance = 'support' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'support' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card e9585f36ae0715fc is no longer a pending review card; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'oppose' THEN
    RAISE EXCEPTION 'Existing card for blumenthal|union_rights changed since review; nothing updated';
  END IF;

  UPDATE pdx_stated_positions
     SET stance = 'support', updated_at = now()
   WHERE id = s.id;

  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb,
         review_note = 'Corrected the existing union-rights card to support, then attached this quote. Both quotes defend workers collective bargaining.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
  sid integer;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'e8838cbcc148fd82' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'markey'
     OR i.issue_key <> 'tariffs_growth' OR i.quote <> 'And despite the President''s outlandish promises, we have lost 80,000 manufacturing jobs since January 20th of 2025. Job openings with manufacturers are down 10 percent. Trump''s tariff taxes are making it harder and harder for small manufacturers to compete.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119shrg63970/html/CHRG-119shrg63970.htm' THEN
    RAISE EXCEPTION 'Review card e8838cbcc148fd82 changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'markey' AND issue_key = 'tariffs_growth' FOR UPDATE;

  IF i.decision = 'published' AND i.stance = 'oppose' AND s.id IS NOT NULL
     AND s.status = 'active' AND s.pipeline_label = 'pipeline_two' AND s.stance = 'oppose'
     AND s.quote = i.quote THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card e8838cbcc148fd82 is no longer pending; nothing replaced';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'support' THEN
    RAISE EXCEPTION 'Existing card for markey|tariffs_growth changed since review; nothing replaced';
  END IF;

  UPDATE pdx_stated_positions
     SET stance = 'oppose', text = 'Ed Markey opposes tariffs that cost American manufacturing jobs.', summary = 'Ed Markey opposes tariffs that cost American manufacturing jobs.',
         source_url = i.source_url, source_label = COALESCE(i.source_label, 'Source'),
         confidence = i.confidence, strength = 'strong', strong_count = 1, weak_count = 0,
         rules_version = 'pipeline-two-v1', status = 'active', provenance = 'pipeline',
         evidence = '[]'::jsonb, consistency = NULL, text_kind = NULL,
         pipeline_label = 'pipeline_two', source_lane = i.source_lane,
         quote = i.quote, promoted_at = now(), updated_at = now()
   WHERE id = s.id
   RETURNING id INTO sid;

  UPDATE pdx_pipeline_two_intake
     SET stance = 'oppose', title = 'Opposes tariffs that cost American manufacturing jobs', summary = 'Ed Markey opposes tariffs that cost American manufacturing jobs.',
         decision = 'published', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb, stated_position_id = sid,
         review_note = 'Replaced the existing tariffs card, whose headline is about commercializing clean technology and does not support tariffs, with this oppose card.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '7d9b87b89cd567be' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'mark_harris'
     OR i.issue_key <> 'gov_regulation' OR i.quote <> 'During the first Trump administration, the President''s focus on deregulation efforts benefited workers.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg60852/html/CHRG-119hhrg60852.htm' THEN
    RAISE EXCEPTION 'Review card 7d9b87b89cd567be changed since review; nothing updated';
  END IF;

  IF i.decision = 'attached' AND i.stance = 'support' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card 7d9b87b89cd567be is no longer a pending review card; nothing attached';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb,
         review_note = 'Attached to the curated red-tape card after its direction was corrected to support. Both quotes praise cutting regulations.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'ecfe0d4ec240de08' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'doris_matsui'
     OR i.issue_key <> 'medicare' OR i.quote <> 'My bill focuses on helping Medicare beneficiaries afford their care, but we can''t ignore the millions of older Americans who aren''t yet eligible for Medicare.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg62884/html/CHRG-119hhrg62884.htm' THEN
    RAISE EXCEPTION 'Review card ecfe0d4ec240de08 changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'doris_matsui' AND issue_key = 'medicare' FOR UPDATE;

  IF i.decision = 'attached' AND i.stance = 'support' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'support' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card ecfe0d4ec240de08 is no longer a pending review card; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'mixed' THEN
    RAISE EXCEPTION 'Existing card for doris_matsui|medicare changed since review; nothing updated';
  END IF;

  UPDATE pdx_stated_positions
     SET stance = 'support', updated_at = now()
   WHERE id = s.id;

  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb,
         review_note = 'Corrected the existing mixed Medicare card to support, then attached this quote.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'ee4abbb55cc9cd69' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'robert_latta'
     OR i.issue_key <> 'energy_production' OR i.quote <> 'The antifossil-fuel agenda does not stop at the State or local laws. Federal policies like the required phaseout of fossil fuel in Federal buildings could jeopardize our national security.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg61790/html/CHRG-119hhrg61790.htm' THEN
    RAISE EXCEPTION 'Review card ee4abbb55cc9cd69 changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'robert_latta' AND issue_key = 'energy_production' FOR UPDATE;

  IF i.decision = 'attached' AND i.stance = 'support' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'support' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card ee4abbb55cc9cd69 is no longer a pending review card; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'oppose' THEN
    RAISE EXCEPTION 'Existing card for robert_latta|energy_production changed since review; nothing updated';
  END IF;

  UPDATE pdx_stated_positions
     SET stance = 'support', updated_at = now()
   WHERE id = s.id;

  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb,
         review_note = 'Corrected the existing energy-production card to support, then attached this quote after fixing its title.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'ee4abbb55cc9cd69' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.title = 'Supports keeping fossil fuels and opposes requiring them to be phased out of federal buildings' THEN
    RETURN;
  END IF;
  IF i.decision <> 'attached' OR i.politician_id <> 'robert_latta' THEN
    RAISE EXCEPTION 'Latta energy card was not attached; title not changed';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET title = 'Supports keeping fossil fuels and opposes requiring them to be phased out of federal buildings',
         summary = 'Robert E. Latta supports keeping fossil fuels and opposes requiring them to be phased out of federal buildings.',
         updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '3869fb0d8af56311' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'maxine_waters'
     OR i.issue_key <> 'financial_regulation' OR i.quote <> 'So, part of the scam against the American people has been to weaken the Securities and Exchange Commission that is the SEC, so that is no longer able to enforce securities laws and protect investors.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg64154/html/CHRG-119hhrg64154.htm' THEN
    RAISE EXCEPTION 'Review card 3869fb0d8af56311 changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'maxine_waters' AND issue_key = 'financial_regulation' FOR UPDATE;
  IF i.decision = 'attached' AND i.stance = 'support' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'support' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'oppose' THEN
    RAISE EXCEPTION 'Review card 3869fb0d8af56311 is no longer the pending oppose card; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'support' THEN
    RAISE EXCEPTION 'Existing card for maxine_waters|financial_regulation is not the expected support card; nothing attached';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET stance = 'support', summary = 'Maxine Waters supports the SEC enforcing securities laws and protecting investors.',
         decision = 'attached', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb,
         review_note = 'Changed this card to support and attached it. Opposing weaker SEC enforcement supports financial regulation.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'bf985fc470aa3974' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'sean_casten'
     OR i.issue_key <> 'bitcoin_crypto_support' OR i.quote <> 'Well, we are out of time, but I welcome any thoughts on how we get those regulated in the same way that other criminals are regulated, reward the same behavior, incentivize the same behavior, and if it is a money transfer business, regulate it like one.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg64154/html/CHRG-119hhrg64154.htm' THEN
    RAISE EXCEPTION 'Review card bf985fc470aa3974 changed since review; nothing updated';
  END IF;

  IF i.decision = 'rejected' AND i.review_status = 'rejected' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card bf985fc470aa3974 is no longer pending; nothing updated';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET decision = 'rejected', review_status = 'rejected', conflict = NULL,
         review_note = 'Rejected for Bitcoin and crypto adoption: calling for crypto ATM regulation does not express opposition to cryptocurrency adoption.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'cce1f86d8607151b' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'trump'
     OR i.issue_key <> 'epstein_files_transparency' OR i.quote <> 'But yeah, I''d be inclined to do the Epstein. I''d have no problem with it.'
     OR i.source_url <> 'https://youtu.be/qCbfTN-caFI?t=2732' THEN
    RAISE EXCEPTION 'Review card cce1f86d8607151b changed since review; nothing updated';
  END IF;

  IF i.decision = 'rejected' AND i.review_status = 'rejected' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card cce1f86d8607151b is no longer pending; nothing updated';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET decision = 'rejected', review_status = 'rejected', conflict = NULL,
         review_note = 'Rejected as a duplicate: the curated Epstein files card already cites this same Lex Fridman quote.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
  sid integer;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '5a9a8e78d68123ba' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'maxwell_frost'
     OR i.issue_key <> 'audit_spending' OR i.quote <> 'I have a crazy idea: No more blank checks for an agency that is not able to pass a clean audit. After years of failed audits, waste, and reckless spending, no more blank checks for the Department of Defense.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63746/html/CHRG-119hhrg63746.htm' THEN
    RAISE EXCEPTION 'Review card 5a9a8e78d68123ba changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'maxwell_frost' AND issue_key = 'audit_spending' FOR UPDATE;

  IF i.decision = 'published' AND i.review_status = 'approved' AND s.id IS NOT NULL
     AND s.status = 'active' AND s.pipeline_label = 'pipeline_two' AND s.stance = 'support'
     AND s.quote = i.quote THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card 5a9a8e78d68123ba is no longer pending; nothing published';
  END IF;
  IF s.id IS NULL OR s.status <> 'withdrawn' THEN
    RAISE EXCEPTION 'Withdrawn card for maxwell_frost|audit_spending changed since review; nothing published';
  END IF;

  UPDATE pdx_stated_positions
     SET stance = 'support', text = 'Maxwell Frost says there should be no more blank checks for the Department of Defense until it passes a clean audit.', summary = 'Maxwell Frost says there should be no more blank checks for the Department of Defense until it passes a clean audit.',
         source_url = i.source_url, source_label = COALESCE(i.source_label, 'Source'),
         confidence = i.confidence, strength = 'strong', strong_count = 1, weak_count = 0,
         rules_version = 'pipeline-two-v1', status = 'active', provenance = 'pipeline',
         evidence = '[]'::jsonb, consistency = NULL, text_kind = NULL,
         pipeline_label = 'pipeline_two', source_lane = i.source_lane,
         quote = i.quote, promoted_at = now(), updated_at = now()
   WHERE id = s.id
   RETURNING id INTO sid;

  UPDATE pdx_pipeline_two_intake
     SET stance = 'support', title = 'No more blank checks for a Pentagon that cannot pass an audit', summary = 'Maxwell Frost says there should be no more blank checks for the Department of Defense until it passes a clean audit.',
         decision = 'published', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb, stated_position_id = sid,
         review_note = 'Published over the withdrawn card. The earlier card was withdrawn because its Evidence Locker evidence no longer qualified, which does not apply to this hearing quote.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
  sid integer;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '4a76a1cfe0a0a0ad' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'maggie_goodlander'
     OR i.issue_key <> 'disaster_resilience' OR i.quote <> 'So our bipartisan bill will make sure that America''s small businesses, our family farmers, never have to face a moment where they''re told, ``We''re sorry, we ran out of money, and nobody told Congress in time to fix it.'''''
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63839/html/CHRG-119hhrg63839.htm' THEN
    RAISE EXCEPTION 'Review card 4a76a1cfe0a0a0ad changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'maggie_goodlander' AND issue_key = 'disaster_resilience' FOR UPDATE;

  IF i.decision = 'published' AND i.review_status = 'approved' AND s.id IS NOT NULL
     AND s.status = 'active' AND s.pipeline_label = 'pipeline_two' AND s.stance = 'support'
     AND s.quote = i.quote THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card 4a76a1cfe0a0a0ad is no longer pending; nothing published';
  END IF;
  IF s.id IS NULL OR s.status <> 'withdrawn' THEN
    RAISE EXCEPTION 'Withdrawn card for maggie_goodlander|disaster_resilience changed since review; nothing published';
  END IF;

  UPDATE pdx_stated_positions
     SET stance = 'support', text = 'Maggie Goodlander supports keeping SBA disaster loans available for small businesses and family farmers.', summary = 'Maggie Goodlander supports keeping SBA disaster loans available for small businesses and family farmers.',
         source_url = i.source_url, source_label = COALESCE(i.source_label, 'Source'),
         confidence = i.confidence, strength = 'strong', strong_count = 1, weak_count = 0,
         rules_version = 'pipeline-two-v1', status = 'active', provenance = 'pipeline',
         evidence = '[]'::jsonb, consistency = NULL, text_kind = NULL,
         pipeline_label = 'pipeline_two', source_lane = i.source_lane,
         quote = i.quote, promoted_at = now(), updated_at = now()
   WHERE id = s.id
   RETURNING id INTO sid;

  UPDATE pdx_pipeline_two_intake
     SET stance = 'support', title = 'Wants SBA disaster loans kept available for small businesses and family farmers', summary = 'Maggie Goodlander supports keeping SBA disaster loans available for small businesses and family farmers.',
         decision = 'published', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb, stated_position_id = sid,
         review_note = 'Published over the withdrawn card. The earlier card was withdrawn because its Evidence Locker evidence no longer qualified, which does not apply to this hearing quote.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
  sid integer;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '20453e3702ce0547' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'ayanna_pressley'
     OR i.issue_key <> 'federal_workforce_cuts' OR i.quote <> 'we have to stop cutting FEMA''s workforce.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg64153/html/CHRG-119hhrg64153.htm' THEN
    RAISE EXCEPTION 'Review card 20453e3702ce0547 changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'ayanna_pressley' AND issue_key = 'federal_workforce_cuts' FOR UPDATE;

  IF i.decision = 'published' AND i.review_status = 'approved' AND s.id IS NOT NULL
     AND s.status = 'active' AND s.pipeline_label = 'pipeline_two' AND s.stance = 'oppose'
     AND s.quote = i.quote THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'oppose' THEN
    RAISE EXCEPTION 'Review card 20453e3702ce0547 is no longer pending; nothing published';
  END IF;
  IF s.id IS NULL OR s.status <> 'withdrawn' THEN
    RAISE EXCEPTION 'Withdrawn card for ayanna_pressley|federal_workforce_cuts changed since review; nothing published';
  END IF;

  UPDATE pdx_stated_positions
     SET stance = 'oppose', text = 'Ayanna Pressley opposes cutting FEMA staff.', summary = 'Ayanna Pressley opposes cutting FEMA staff.',
         source_url = i.source_url, source_label = COALESCE(i.source_label, 'Source'),
         confidence = i.confidence, strength = 'strong', strong_count = 1, weak_count = 0,
         rules_version = 'pipeline-two-v1', status = 'active', provenance = 'pipeline',
         evidence = '[]'::jsonb, consistency = NULL, text_kind = NULL,
         pipeline_label = 'pipeline_two', source_lane = i.source_lane,
         quote = i.quote, promoted_at = now(), updated_at = now()
   WHERE id = s.id
   RETURNING id INTO sid;

  UPDATE pdx_pipeline_two_intake
     SET stance = 'oppose', title = 'Opposes cutting FEMA staff', summary = 'Ayanna Pressley opposes cutting FEMA staff.',
         decision = 'published', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb, stated_position_id = sid,
         review_note = 'Published over the withdrawn card. The earlier card was withdrawn because its Evidence Locker evidence no longer qualified, which does not apply to this hearing quote.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
  sid integer;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'e8a3ffced4cf46f6' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'john_cornyn'
     OR i.issue_key <> 'health_drug_prices' OR i.quote <> 'That is why Senator Blumenthal and I have offered up the Affordable Prescriptions for Patients Act in the Senate.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-117hhrg48272/html/CHRG-117hhrg48272.htm' THEN
    RAISE EXCEPTION 'Review card e8a3ffced4cf46f6 changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'john_cornyn' AND issue_key = 'health_drug_prices' FOR UPDATE;

  IF i.decision = 'published' AND i.review_status = 'approved' AND s.id IS NOT NULL
     AND s.status = 'active' AND s.pipeline_label = 'pipeline_two' AND s.stance = 'support'
     AND s.quote = i.quote THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card e8a3ffced4cf46f6 is no longer pending; nothing published';
  END IF;
  IF s.id IS NULL OR s.status <> 'withdrawn' THEN
    RAISE EXCEPTION 'Withdrawn card for john_cornyn|health_drug_prices changed since review; nothing published';
  END IF;

  UPDATE pdx_stated_positions
     SET stance = 'support', text = 'John Cornyn supports the Affordable Prescriptions for Patients Act.', summary = 'John Cornyn supports the Affordable Prescriptions for Patients Act.',
         source_url = i.source_url, source_label = COALESCE(i.source_label, 'Source'),
         confidence = i.confidence, strength = 'strong', strong_count = 1, weak_count = 0,
         rules_version = 'pipeline-two-v1', status = 'active', provenance = 'pipeline',
         evidence = '[]'::jsonb, consistency = NULL, text_kind = NULL,
         pipeline_label = 'pipeline_two', source_lane = i.source_lane,
         quote = i.quote, promoted_at = now(), updated_at = now()
   WHERE id = s.id
   RETURNING id INTO sid;

  UPDATE pdx_pipeline_two_intake
     SET stance = 'support', title = 'Supports the Affordable Prescriptions for Patients Act', summary = 'John Cornyn supports the Affordable Prescriptions for Patients Act.',
         decision = 'published', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb, stated_position_id = sid,
         review_note = 'Published over the withdrawn card. The earlier card was withdrawn because its Evidence Locker evidence no longer qualified, which does not apply to this hearing quote.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
  sid integer;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'deb45e2c97e5488a' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'raskin'
     OR i.issue_key <> 'econ_corp_account' OR i.quote <> 'Protecting competition requires regulators willing to say ``no'''' to corporate consolidation.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg64097/html/CHRG-119hhrg64097.htm' THEN
    RAISE EXCEPTION 'Review card deb45e2c97e5488a changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'raskin' AND issue_key = 'econ_corp_account' FOR UPDATE;

  IF i.decision = 'published' AND i.review_status = 'approved' AND s.id IS NOT NULL
     AND s.status = 'active' AND s.pipeline_label = 'pipeline_two' AND s.stance = 'support'
     AND s.quote = i.quote THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card deb45e2c97e5488a is no longer pending; nothing published';
  END IF;
  IF s.id IS NULL OR s.status <> 'withdrawn' THEN
    RAISE EXCEPTION 'Withdrawn card for raskin|econ_corp_account changed since review; nothing published';
  END IF;

  UPDATE pdx_stated_positions
     SET stance = 'support', text = 'Jamie Raskin supports vigorous antitrust enforcement to block corporate consolidation.', summary = 'Jamie Raskin supports vigorous antitrust enforcement to block corporate consolidation.',
         source_url = i.source_url, source_label = COALESCE(i.source_label, 'Source'),
         confidence = i.confidence, strength = 'strong', strong_count = 1, weak_count = 0,
         rules_version = 'pipeline-two-v1', status = 'active', provenance = 'pipeline',
         evidence = '[]'::jsonb, consistency = NULL, text_kind = NULL,
         pipeline_label = 'pipeline_two', source_lane = i.source_lane,
         quote = i.quote, promoted_at = now(), updated_at = now()
   WHERE id = s.id
   RETURNING id INTO sid;

  UPDATE pdx_pipeline_two_intake
     SET stance = 'support', title = 'Supports vigorous antitrust enforcement to block corporate consolidation', summary = 'Jamie Raskin supports vigorous antitrust enforcement to block corporate consolidation.',
         decision = 'published', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb, stated_position_id = sid,
         review_note = 'Published over the withdrawn card. The earlier card was withdrawn because its Evidence Locker evidence no longer qualified, which does not apply to this hearing quote.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
  sid integer;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '58e466fe0e50d0ae' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'bobby_scott'
     OR i.issue_key <> 'student_debt_college_access' OR i.quote <> 'I would be remiss if I did not note that the Department''s Fiscal Year 2026 budget proposal would make it more difficult for students to enroll in and afford a college education, by proposing reductions in funding to need based grants, such as Pell and work study.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63055/html/CHRG-119hhrg63055.htm' THEN
    RAISE EXCEPTION 'Review card 58e466fe0e50d0ae changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'bobby_scott' AND issue_key = 'student_debt_college_access' FOR UPDATE;

  IF i.decision = 'published' AND i.review_status = 'approved' AND s.id IS NOT NULL
     AND s.status = 'active' AND s.pipeline_label = 'pipeline_two' AND s.stance = 'support'
     AND s.quote = i.quote THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card 58e466fe0e50d0ae is no longer pending; nothing published';
  END IF;
  IF s.id IS NULL OR s.status <> 'withdrawn' THEN
    RAISE EXCEPTION 'Withdrawn card for bobby_scott|student_debt_college_access changed since review; nothing published';
  END IF;

  UPDATE pdx_stated_positions
     SET stance = 'support', text = 'Bobby Scott supports protecting Pell Grants and work-study from proposed funding cuts.', summary = 'Bobby Scott supports protecting Pell Grants and work-study from proposed funding cuts.',
         source_url = i.source_url, source_label = COALESCE(i.source_label, 'Source'),
         confidence = i.confidence, strength = 'strong', strong_count = 1, weak_count = 0,
         rules_version = 'pipeline-two-v1', status = 'active', provenance = 'pipeline',
         evidence = '[]'::jsonb, consistency = NULL, text_kind = NULL,
         pipeline_label = 'pipeline_two', source_lane = i.source_lane,
         quote = i.quote, promoted_at = now(), updated_at = now()
   WHERE id = s.id
   RETURNING id INTO sid;

  UPDATE pdx_pipeline_two_intake
     SET stance = 'support', title = 'Supports protecting Pell Grants and work-study from proposed cuts', summary = 'Bobby Scott supports protecting Pell Grants and work-study from proposed funding cuts.',
         decision = 'published', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb, stated_position_id = sid,
         review_note = 'Published over the withdrawn card. The earlier card was withdrawn because its Evidence Locker evidence no longer qualified, which does not apply to this hearing quote.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
  sid integer;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'a8f7461d23243957' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'maggie_goodlander'
     OR i.issue_key <> 'econ_smallbiz' OR i.quote <> 'And I am here now and I want to write better rules of the road that are going to help businesses trapped in the second Valley of Death.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63917/html/CHRG-119hhrg63917.htm' THEN
    RAISE EXCEPTION 'Review card a8f7461d23243957 changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'maggie_goodlander' AND issue_key = 'econ_smallbiz' FOR UPDATE;

  IF i.decision = 'published' AND i.review_status = 'approved' AND s.id IS NOT NULL
     AND s.status = 'active' AND s.pipeline_label = 'pipeline_two' AND s.stance = 'support'
     AND s.quote = i.quote THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card a8f7461d23243957 is no longer pending; nothing published';
  END IF;
  IF s.id IS NULL OR s.status <> 'withdrawn' THEN
    RAISE EXCEPTION 'Withdrawn card for maggie_goodlander|econ_smallbiz changed since review; nothing published';
  END IF;

  UPDATE pdx_stated_positions
     SET stance = 'support', text = 'Maggie Goodlander wants federal rules rewritten so small businesses are not trapped as they try to grow.', summary = 'Maggie Goodlander wants federal rules rewritten so small businesses are not trapped as they try to grow.',
         source_url = i.source_url, source_label = COALESCE(i.source_label, 'Source'),
         confidence = i.confidence, strength = 'strong', strong_count = 1, weak_count = 0,
         rules_version = 'pipeline-two-v1', status = 'active', provenance = 'pipeline',
         evidence = '[]'::jsonb, consistency = NULL, text_kind = NULL,
         pipeline_label = 'pipeline_two', source_lane = i.source_lane,
         quote = i.quote, promoted_at = now(), updated_at = now()
   WHERE id = s.id
   RETURNING id INTO sid;

  UPDATE pdx_pipeline_two_intake
     SET stance = 'support', title = 'Rewrite federal rules so small businesses are not trapped as they try to grow', summary = 'Maggie Goodlander wants federal rules rewritten so small businesses are not trapped as they try to grow.',
         decision = 'published', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb, stated_position_id = sid,
         review_note = 'Published over the withdrawn card. The earlier card was withdrawn because its Evidence Locker evidence no longer qualified, which does not apply to this hearing quote.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
  sid integer;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '784dc8fe64cd6ee2' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'rob_bresnahan'
     OR i.issue_key <> 'gov_regulation' OR i.quote <> 'Obviously, that barrier to enter the marketplace shouldn''t be impeded by unnecessary paperwork.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63917/html/CHRG-119hhrg63917.htm' THEN
    RAISE EXCEPTION 'Review card 784dc8fe64cd6ee2 changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'rob_bresnahan' AND issue_key = 'gov_regulation' FOR UPDATE;

  IF i.decision = 'published' AND i.review_status = 'approved' AND s.id IS NOT NULL
     AND s.status = 'active' AND s.pipeline_label = 'pipeline_two' AND s.stance = 'support'
     AND s.quote = i.quote THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card 784dc8fe64cd6ee2 is no longer pending; nothing published';
  END IF;
  IF s.id IS NULL OR s.status <> 'withdrawn' THEN
    RAISE EXCEPTION 'Withdrawn card for rob_bresnahan|gov_regulation changed since review; nothing published';
  END IF;

  UPDATE pdx_stated_positions
     SET stance = 'support', text = 'Rob Bresnahan wants unnecessary paperwork removed so it does not block businesses from entering the defense marketplace.', summary = 'Rob Bresnahan wants unnecessary paperwork removed so it does not block businesses from entering the defense marketplace.',
         source_url = i.source_url, source_label = COALESCE(i.source_label, 'Source'),
         confidence = i.confidence, strength = 'strong', strong_count = 1, weak_count = 0,
         rules_version = 'pipeline-two-v1', status = 'active', provenance = 'pipeline',
         evidence = '[]'::jsonb, consistency = NULL, text_kind = NULL,
         pipeline_label = 'pipeline_two', source_lane = i.source_lane,
         quote = i.quote, promoted_at = now(), updated_at = now()
   WHERE id = s.id
   RETURNING id INTO sid;

  UPDATE pdx_pipeline_two_intake
     SET stance = 'support', title = 'Remove unnecessary paperwork that blocks businesses from entering the defense marketplace', summary = 'Rob Bresnahan wants unnecessary paperwork removed so it does not block businesses from entering the defense marketplace.',
         decision = 'published', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb, stated_position_id = sid,
         review_note = 'Published over the withdrawn card. The earlier card was withdrawn because its Evidence Locker evidence no longer qualified, which does not apply to this hearing quote.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
  sid integer;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '2fa2d461f8bf4e37' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'bryan_steil'
     OR i.issue_key <> 'election_security' OR i.quote <> 'States can use these funds to strengthen election security, such as updating cybersecurity for voting systems or acquiring secure paper ballots.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63800/html/CHRG-119hhrg63800.htm' THEN
    RAISE EXCEPTION 'Review card 2fa2d461f8bf4e37 changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'bryan_steil' AND issue_key = 'election_security' FOR UPDATE;

  IF i.decision = 'published' AND i.review_status = 'approved' AND s.id IS NOT NULL
     AND s.status = 'active' AND s.pipeline_label = 'pipeline_two' AND s.stance = 'support'
     AND s.quote = i.quote THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card 2fa2d461f8bf4e37 is no longer pending; nothing published';
  END IF;
  IF s.id IS NULL OR s.status <> 'withdrawn' THEN
    RAISE EXCEPTION 'Withdrawn card for bryan_steil|election_security changed since review; nothing published';
  END IF;

  UPDATE pdx_stated_positions
     SET stance = 'support', text = 'Bryan Steil supports redirecting unused presidential campaign funds to state election security.', summary = 'Bryan Steil supports redirecting unused presidential campaign funds to state election security.',
         source_url = i.source_url, source_label = COALESCE(i.source_label, 'Source'),
         confidence = i.confidence, strength = 'strong', strong_count = 1, weak_count = 0,
         rules_version = 'pipeline-two-v1', status = 'active', provenance = 'pipeline',
         evidence = '[]'::jsonb, consistency = NULL, text_kind = NULL,
         pipeline_label = 'pipeline_two', source_lane = i.source_lane,
         quote = i.quote, promoted_at = now(), updated_at = now()
   WHERE id = s.id
   RETURNING id INTO sid;

  UPDATE pdx_pipeline_two_intake
     SET stance = 'support', title = 'Supports redirecting unused presidential campaign funds to state election security', summary = 'Bryan Steil supports redirecting unused presidential campaign funds to state election security.',
         decision = 'published', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb, stated_position_id = sid,
         review_note = 'Published over the withdrawn card. The earlier card was withdrawn because its Evidence Locker evidence no longer qualified, which does not apply to this hearing quote.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
  sid integer;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '9e7d0a07057050eb' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'yassamin_ansari'
     OR i.issue_key <> 'gun_safety' OR i.quote <> 'If you want a ballroom that works, here is what it should stand for. Ban on assault weapons, accountability for gun manufacturers, licensing requirements for gun owners, limits on high-capacity magazines, red flag laws to stop tragedies before they happen, oversight of gun sales, our kids safe in schools and public spaces, mental health support, and community violence prevention.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63745/html/CHRG-119hhrg63745.htm' THEN
    RAISE EXCEPTION 'Review card 9e7d0a07057050eb changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'yassamin_ansari' AND issue_key = 'gun_safety' FOR UPDATE;

  IF i.decision = 'published' AND i.review_status = 'approved' AND s.id IS NOT NULL
     AND s.status = 'active' AND s.pipeline_label = 'pipeline_two' AND s.stance = 'support'
     AND s.quote = i.quote THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card 9e7d0a07057050eb is no longer pending; nothing published';
  END IF;
  IF s.id IS NULL OR s.status <> 'withdrawn' THEN
    RAISE EXCEPTION 'Withdrawn card for yassamin_ansari|gun_safety changed since review; nothing published';
  END IF;

  UPDATE pdx_stated_positions
     SET stance = 'support', text = 'Yassamin Ansari supports banning assault weapons and high-capacity magazines and enacting red flag laws and licensing for gun owners.', summary = 'Yassamin Ansari supports banning assault weapons and high-capacity magazines and enacting red flag laws and licensing for gun owners.',
         source_url = i.source_url, source_label = COALESCE(i.source_label, 'Source'),
         confidence = i.confidence, strength = 'strong', strong_count = 1, weak_count = 0,
         rules_version = 'pipeline-two-v1', status = 'active', provenance = 'pipeline',
         evidence = '[]'::jsonb, consistency = NULL, text_kind = NULL,
         pipeline_label = 'pipeline_two', source_lane = i.source_lane,
         quote = i.quote, promoted_at = now(), updated_at = now()
   WHERE id = s.id
   RETURNING id INTO sid;

  UPDATE pdx_pipeline_two_intake
     SET stance = 'support', title = 'Ban assault weapons and high-capacity magazines and enact red flag laws and licensing for gun owners', summary = 'Yassamin Ansari supports banning assault weapons and high-capacity magazines and enacting red flag laws and licensing for gun owners.',
         decision = 'published', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb, stated_position_id = sid,
         review_note = 'Published over the withdrawn card. The earlier card was withdrawn because its Evidence Locker evidence no longer qualified, which does not apply to this hearing quote.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
  sid integer;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '9395b9753128a5bd' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'bobby_scott'
     OR i.issue_key <> 'free_speech' OR i.quote <> 'As Professor Cole said in his written testimony, we must tolerate offensive speech, even when listeners experience it as deeply harmful, because giving government officials to determine whose views can be heard, and whose should be silenced, is a greater danger.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg61619/html/CHRG-119hhrg61619.htm' THEN
    RAISE EXCEPTION 'Review card 9395b9753128a5bd changed since review; nothing updated';
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'bobby_scott' AND issue_key = 'free_speech' FOR UPDATE;

  IF i.decision = 'published' AND i.review_status = 'approved' AND s.id IS NOT NULL
     AND s.status = 'active' AND s.pipeline_label = 'pipeline_two' AND s.stance = 'support'
     AND s.quote = i.quote THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card 9395b9753128a5bd is no longer pending; nothing published';
  END IF;
  IF s.id IS NULL OR s.status <> 'withdrawn' THEN
    RAISE EXCEPTION 'Withdrawn card for bobby_scott|free_speech changed since review; nothing published';
  END IF;

  UPDATE pdx_stated_positions
     SET stance = 'support', text = 'Bobby Scott supports protecting free speech and opposes government officials deciding which views may be heard.', summary = 'Bobby Scott supports protecting free speech and opposes government officials deciding which views may be heard.',
         source_url = i.source_url, source_label = COALESCE(i.source_label, 'Source'),
         confidence = i.confidence, strength = 'strong', strong_count = 1, weak_count = 0,
         rules_version = 'pipeline-two-v1', status = 'active', provenance = 'pipeline',
         evidence = '[]'::jsonb, consistency = NULL, text_kind = NULL,
         pipeline_label = 'pipeline_two', source_lane = i.source_lane,
         quote = i.quote, promoted_at = now(), updated_at = now()
   WHERE id = s.id
   RETURNING id INTO sid;

  UPDATE pdx_pipeline_two_intake
     SET stance = 'support', title = 'Supports protecting free speech from government officials deciding which views may be heard', summary = 'Bobby Scott supports protecting free speech and opposes government officials deciding which views may be heard.',
         decision = 'published', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb, stated_position_id = sid,
         review_note = 'Published over the withdrawn card. The earlier card was withdrawn because its Evidence Locker evidence no longer qualified, which does not apply to this hearing quote.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'c89e2cea37131c24' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'raskin'
     OR i.issue_key <> 'econ_corp_account' OR i.quote <> 'It seems fundamentally unfair that the league should get billion-dollar deals, the networks should get billion-dollar contracts, but the fans are left out in the cold, that hardly captures the spirit of the antitrust exemption that Congress passed in 1961.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63977/html/CHRG-119hhrg63977.htm' THEN
    RAISE EXCEPTION 'Review card c89e2cea37131c24 changed since review; nothing updated';
  END IF;

  IF i.decision = 'attached' AND i.stance = 'support' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card c89e2cea37131c24 is no longer a pending review card; nothing attached';
  END IF;
  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'raskin' AND issue_key = 'econ_corp_account' FOR UPDATE;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'support' THEN
    RAISE EXCEPTION 'Existing card for raskin|econ_corp_account is not the expected support card; nothing attached';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL,
         reasons = '[]'::jsonb,
         review_note = 'Attached as supporting evidence on the published Raskin corporate-accountability card. This is a distinct quote about sports broadcast deals.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;


DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '9b5abebeeab0c228' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'duckworth'
     OR i.issue_key <> 'gov_services' OR i.quote <> 'The 1500-Hour Rule that came out of the Colgan air tragedy must be maintained.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119shrg64617/html/CHRG-119shrg64617.htm' THEN
    RAISE EXCEPTION 'Review card 9b5abebeeab0c228 changed since review; nothing updated';
  END IF;

  IF i.decision = 'rejected' AND i.review_status = 'rejected' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card 9b5abebeeab0c228 is no longer pending; nothing updated';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET decision = 'rejected', review_status = 'rejected', conflict = NULL,
         review_note = 'Rejected for public services: maintaining the 1,500-hour pilot training rule is an aviation-safety position, not a call to invest in public services.', reviewed_by = 'owner review triage', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;
