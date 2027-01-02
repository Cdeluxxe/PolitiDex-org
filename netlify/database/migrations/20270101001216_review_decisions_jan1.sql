-- Apply Colt's January 1 judgment-call review decisions, plus the 1:00 PM Raskin hearings-drip quote.
-- Guarded to the recorded intake rows. Safe to rerun. A database without these intake rows is unchanged.
-- A row that no longer matches the recorded state stops the migration.

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '612b93be55fe9c7e' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'kathy_hochul'
     OR i.quote <> 'My views on immigration are simple and direct. Our Nation needs secure borders, our Nation needs comprehensive immigration reform from this body, and our state laws dictate that we cooperate with ICE in criminal cases, and our values dictate that we treat all law-abiding people with dignity and respect.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg60813/html/CHRG-119hhrg60813.htm' THEN
    RAISE EXCEPTION 'Review card 612b93be55fe9c7e changed since review; nothing updated';
  END IF;
  IF i.decision = 'attached' AND i.review_status = 'approved' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card 612b93be55fe9c7e is no longer pending; nothing updated';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL, reasons = '[]'::jsonb, review_note = 'Attached as extra proof on the curated mixed immigration card. The card stays mixed. The quote is also listed on the curated card sources because a support attachment is not shown on a mixed card.', reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '10666de61ffe404c' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'jeffries'
     OR i.quote <> 'And that is why I believe the responsible thing to do is to move beyond it.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-117hhrg47122/html/CHRG-117hhrg47122.htm' THEN
    RAISE EXCEPTION 'Review card 10666de61ffe404c changed since review; nothing updated';
  END IF;
  IF i.decision = 'attached' AND i.review_status = 'approved' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card 10666de61ffe404c is no longer pending; nothing updated';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL, reasons = '[]'::jsonb, review_note = 'Not a flip. Both quotes stay. The 2025 objection was about suspending the debt ceiling for the tax-cut package. The 2022 quote is listed on the curated card sources.', reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '50547045dcda439f' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'raskin'
     OR i.quote <> 'It would be far more meaningful for us to be talking about comprehensive immigration reform.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63756/html/CHRG-119hhrg63756.htm' THEN
    RAISE EXCEPTION 'Review card 50547045dcda439f changed since review; nothing updated';
  END IF;
  IF i.decision = 'attached' AND i.review_status = 'approved' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card 50547045dcda439f is no longer pending; nothing updated';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL, reasons = '[]'::jsonb, review_note = 'Corrected the curated immigration_reform card to support and attached this comprehensive-reform quote.', reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'ec28d73931f6c42b' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'maggie_hassan'
     OR i.quote <> 'We should provide more resources to border agencies, hire more personnel, and deploy more equipment that can detect drugs in all kinds of vehicles.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-118shrg55396/html/CHRG-118shrg55396.htm' THEN
    RAISE EXCEPTION 'Review card ec28d73931f6c42b changed since review; nothing updated';
  END IF;
  IF i.decision = 'attached' AND i.review_status = 'approved' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card ec28d73931f6c42b is no longer pending; nothing updated';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL, reasons = '[]'::jsonb, review_note = 'Attached as extra proof on the curated mixed border-security card. The card stays mixed. The quote is also listed on the curated card sources.', reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'f321e85a167ad46a' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'delauro'
     OR i.quote <> 'I am looking forward to staying in touch on that process and looking at, what are the kinds of incentives or proposals that we can make in order to look at how we can renegotiate this and make it work, and have it be a worker-centric trade agreement, which is where our trade agreements should be.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg65761/html/CHRG-119hhrg65761.htm' THEN
    RAISE EXCEPTION 'Review card f321e85a167ad46a changed since review; nothing updated';
  END IF;
  IF i.decision = 'attached' AND i.review_status = 'approved' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card f321e85a167ad46a is no longer pending; nothing updated';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL, reasons = '[]'::jsonb, review_note = 'Switched the curated trade card to support and attached this verbatim quote, replacing the summary.', reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '00d48cb353c1b13b' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'ron_johnson'
     OR i.quote <> 'Acting Director Rowe, in our secure briefing last week, I made the point that if you do not want conspiracy theories to spread, you need to provide information.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-118shrg56406/html/CHRG-118shrg56406.htm' THEN
    RAISE EXCEPTION 'Review card 00d48cb353c1b13b changed since review; nothing updated';
  END IF;
  IF i.decision = 'attached' AND i.review_status = 'approved' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card 00d48cb353c1b13b is no longer pending; nothing updated';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL, reasons = '[]'::jsonb, review_note = 'Attached the verbatim quote. The curated card stays mixed pending the verbatim sweep replacing the summary. The quote is also listed on the curated card sources.', reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'd5fc0fdf62d52a37' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'guthrie'
     OR i.quote <> 'For America to be the global leader in AI innovation, including industries in--including an industry such as mental healthcare, we must be proactive in developing safe technologies to make Americans'' lives better.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg61999/html/CHRG-119hhrg61999.htm' THEN
    RAISE EXCEPTION 'Review card d5fc0fdf62d52a37 changed since review; nothing updated';
  END IF;
  IF i.decision = 'attached' AND i.review_status = 'approved' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card d5fc0fdf62d52a37 is no longer pending; nothing updated';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL, reasons = '[]'::jsonb, review_note = 'Kept the curated mixed AI card and replaced the summary with this verbatim quote.', reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'cca685293b3e2be9' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'cantwell'
     OR i.quote <> 'We certainly want a very strong Jones Act, and we certainly want a very strong shipbuilding.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119shrg64450/html/CHRG-119shrg64450.htm' THEN
    RAISE EXCEPTION 'Review card cca685293b3e2be9 changed since review; nothing updated';
  END IF;
  IF i.decision = 'attached' AND i.review_status = 'approved' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card cca685293b3e2be9 is no longer pending; nothing updated';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL, reasons = '[]'::jsonb, review_note = 'Kept the curated mixed trade card, attached this Jones Act quote, and replaced the summary with these words.', reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '39c9a27c0b03af50' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'mcmahon'
     OR i.quote <> 'I believe that if colleges and universities have a little skin in the game, and they have to repay part of that loan, they will take a look at what their costs are, as we are looking at education across the board.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63055/html/CHRG-119hhrg63055.htm' THEN
    RAISE EXCEPTION 'Review card 39c9a27c0b03af50 changed since review; nothing updated';
  END IF;
  IF i.decision = 'attached' AND i.review_status = 'approved' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card 39c9a27c0b03af50 is no longer pending; nothing updated';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL, reasons = '[]'::jsonb, review_note = 'Switched the curated college-cost card to support and replaced the summary with this skin-in-the-game quote.', reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '800b140fa10e1b81' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'raskin'
     OR i.quote <> 'We need an immigration system that gives dreamers and others who have built a productive and law-abiding life in our country a pathway to legal status.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63454/html/CHRG-119hhrg63454.htm' THEN
    RAISE EXCEPTION 'Review card 800b140fa10e1b81 changed since review; nothing updated';
  END IF;
  IF i.decision = 'attached' AND i.review_status = 'approved' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card 800b140fa10e1b81 is no longer pending; nothing updated';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET decision = 'attached', review_status = 'approved', conflict = NULL, reasons = '[]'::jsonb, review_note = 'Attached as supporting evidence on the corrected Raskin immigration_reform support card. Same hearing, his own words, not a duplicate of the comprehensive-reform quote.', reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '5071fd61b8ac9239' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'mark_harris'
     OR i.quote <> 'As I''ve stated before, I actually have worked for and been a part of Family Research Council, and it is, frankly, a profamily, prolife group that promotes the Christian values that are held by many Americans in this country.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63957/html/CHRG-119hhrg63957.htm' THEN
    RAISE EXCEPTION 'Review card 5071fd61b8ac9239 changed since review; nothing updated';
  END IF;
  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'mark_harris' AND issue_key = 'pro_life' FOR UPDATE;
  IF i.decision = 'attached' AND i.review_status = 'approved' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'support' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card 5071fd61b8ac9239 is no longer pending; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'mixed' THEN
    RAISE EXCEPTION 'Existing card for mark_harris|pro_life changed since review; nothing updated';
  END IF;
  UPDATE pdx_stated_positions
     SET stance = 'support', text = 'No American should ever have their tax dollars used to shuttle illegal aliens across state lines for abortions', quote = 'No American should ever have their tax dollars used to shuttle illegal aliens across state lines for abortions', source_url = 'https://markharris.house.gov/media/press-releases/harris-miller-lead-28-republicans-slamming-brakes-abortion-tourism-program', source_label = 'Source: official House page', updated_at = now()
   WHERE id = s.id;
  UPDATE pdx_pipeline_two_intake
     SET stance = 'support', decision = 'attached', review_status = 'approved', conflict = NULL, reasons = '[]'::jsonb,
         review_note = 'Changed the pro-life card to support and attached the hearing quote. The old release is his own pro-life sentence, not an opposite position.', reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '09d5f5d2c574928c' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'cruz'
     OR i.quote <> 'This bill would institute two types of preclearance: preclearance for everyone Democrats don''t like and preclearance for everything they don''t like.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-118shrg58371/html/CHRG-118shrg58371.htm' THEN
    RAISE EXCEPTION 'Review card 09d5f5d2c574928c changed since review; nothing updated';
  END IF;
  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'cruz' AND issue_key = 'voting_access' FOR UPDATE;
  IF i.decision = 'attached' AND i.review_status = 'approved' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'oppose' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card 09d5f5d2c574928c is no longer pending; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'support' THEN
    RAISE EXCEPTION 'Existing card for cruz|voting_access changed since review; nothing updated';
  END IF;
  UPDATE pdx_stated_positions
     SET stance = 'oppose', text = 'Today, the Texas House passed SB 7 on second reading, a bill to safeguard our elections in Texas, despite immense pressure from woke corporations and the liberal media. The bill protects the voting rights of 29 million Texans and would make our elections in Texas more accessible and more secure. When Texans go to cast a vote, that vote should count. I am grateful for the Republicans and the Leadership in the Texas House and Senate who have been leading the fight to protect the integrity of our elections in Texas, and I hope that this bill becomes law.', quote = 'Today, the Texas House passed SB 7 on second reading, a bill to safeguard our elections in Texas, despite immense pressure from woke corporations and the liberal media. The bill protects the voting rights of 29 million Texans and would make our elections in Texas more accessible and more secure. When Texans go to cast a vote, that vote should count. I am grateful for the Republicans and the Leadership in the Texas House and Senate who have been leading the fight to protect the integrity of our elections in Texas, and I hope that this bill becomes law.', updated_at = now()
   WHERE id = s.id;
  UPDATE pdx_pipeline_two_intake
     SET stance = 'oppose', decision = 'attached', review_status = 'approved', conflict = NULL, reasons = '[]'::jsonb,
         review_note = 'Mislabel, not a flip. Switched voting access to oppose and replaced the press-release opening with his SB 7 statement. Flag: the statement says the bill would make elections more accessible and more secure.', reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'a042a8236668e799' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'scott_peters'
     OR i.quote <> 'Democrats know that we need more resources at the southern border.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-118hhrg55834/html/CHRG-118hhrg55834.htm' THEN
    RAISE EXCEPTION 'Review card a042a8236668e799 changed since review; nothing updated';
  END IF;
  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'scott_peters' AND issue_key = 'border_security' FOR UPDATE;
  IF i.decision = 'attached' AND i.review_status = 'approved' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'support' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card a042a8236668e799 is no longer pending; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'mixed' THEN
    RAISE EXCEPTION 'Existing card for scott_peters|border_security changed since review; nothing updated';
  END IF;
  UPDATE pdx_stated_positions
     SET stance = 'support', text = 'Democrats know that we need more resources at the southern border.', quote = 'Democrats know that we need more resources at the southern border.', source_url = 'https://www.govinfo.gov/content/pkg/CHRG-118hhrg55834/html/CHRG-118hhrg55834.htm', source_label = 'GovInfo — House Committee on the Budget, The Cost of the Border Crisis, May 8, 2024', updated_at = now()
   WHERE id = s.id;
  UPDATE pdx_pipeline_two_intake
     SET stance = 'support', decision = 'attached', review_status = 'approved', conflict = NULL, reasons = '[]'::jsonb,
         review_note = 'Set border security to support and attached the southern-border resources quote. The schools and hospitals sentence is a separate deportations card.', reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '8dd1624999400f13' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'lateefah_simon'
     OR i.quote <> 'Now, before we give another dollar to this Administration''s immigration enforcement machine, we must examine consequences of these policies firsthand. We should be examining facilities like Delaney Hall where reports of inadequate medical care have been met by this Administration with indifference.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63956/html/CHRG-119hhrg63956.htm' THEN
    RAISE EXCEPTION 'Review card 8dd1624999400f13 changed since review; nothing updated';
  END IF;
  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'lateefah_simon' AND issue_key = 'border_security' FOR UPDATE;
  IF i.decision = 'attached' AND i.review_status = 'approved' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'oppose' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card 8dd1624999400f13 is no longer pending; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'support' THEN
    RAISE EXCEPTION 'Existing card for lateefah_simon|border_security changed since review; nothing updated';
  END IF;
  UPDATE pdx_stated_positions
     SET stance = 'oppose', text = 'ICE and CBP do not need more funding to terrorize communities or kill more people.', quote = 'ICE and CBP do not need more funding to terrorize communities or kill more people.', updated_at = now()
   WHERE id = s.id;
  UPDATE pdx_pipeline_two_intake
     SET stance = 'oppose', decision = 'attached', review_status = 'approved', conflict = NULL, reasons = '[]'::jsonb,
         review_note = 'Mislabel, not a flip. Switched border security to oppose and replaced the stored sentence with her own words from the same statement. Both verbatim quotes stay.', reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '1bd48b752c4e84bd' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'ayanna_pressley'
     OR i.quote <> 'The Trump Administration''s chaotic campaign of lawlessness and cruelty is traumatizing our children. ICE is detaining people who have committed no crimes, people in our country with legal statuses and even American citizens.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63956/html/CHRG-119hhrg63956.htm' THEN
    RAISE EXCEPTION 'Review card 1bd48b752c4e84bd changed since review; nothing updated';
  END IF;
  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'ayanna_pressley' AND issue_key = 'deportations' FOR UPDATE;
  IF i.decision = 'attached' AND i.review_status = 'approved' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'oppose' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card 1bd48b752c4e84bd is no longer pending; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'mixed' THEN
    RAISE EXCEPTION 'Existing card for ayanna_pressley|deportations changed since review; nothing updated';
  END IF;
  UPDATE pdx_stated_positions
     SET stance = 'oppose', text = 'For those of us living in the Massachusetts 7th Congressional District, a district that is over 30% immigrant, we know firsthand that the cruel and xenophobic policies coming out of this White House have destabilized families and stoked fear in immigrant communities far beyond the Southern border', quote = 'For those of us living in the Massachusetts 7th Congressional District, a district that is over 30% immigrant, we know firsthand that the cruel and xenophobic policies coming out of this White House have destabilized families and stoked fear in immigrant communities far beyond the Southern border', updated_at = now()
   WHERE id = s.id;
  UPDATE pdx_pipeline_two_intake
     SET stance = 'oppose', decision = 'attached', review_status = 'approved', conflict = NULL, reasons = '[]'::jsonb,
         review_note = 'Switched deportations to oppose. Title: Wants deportations and detention narrowed, not ended. Replaced the 2019 press-release opening with her verbatim words and attached the June 2026 quote.', reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '4179337805c1a03a' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'blumenthal'
     OR i.quote <> 'It must ensure that whistleblowers feel safe to speak up, and know their concerns will be addressed when they do and that they will see the results of those concerns as expressed.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-118shrg57033/html/CHRG-118shrg57033.htm' THEN
    RAISE EXCEPTION 'Review card 4179337805c1a03a changed since review; nothing updated';
  END IF;
  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'blumenthal' AND issue_key = 'econ_workers' FOR UPDATE;
  IF i.decision = 'attached' AND i.review_status = 'approved' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'support' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card 4179337805c1a03a is no longer pending; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'mixed' THEN
    RAISE EXCEPTION 'Existing card for blumenthal|econ_workers changed since review; nothing updated';
  END IF;
  UPDATE pdx_stated_positions
     SET stance = 'support', text = 'Forced arbitration is unfair and un-American – and during a global pandemic, it’s also unsafe. Workers forced into a rigged arbitration system have lost one of the most powerful tools they have to hold employers accountable for gambling with their safety: access to justice', quote = 'Forced arbitration is unfair and un-American – and during a global pandemic, it’s also unsafe. Workers forced into a rigged arbitration system have lost one of the most powerful tools they have to hold employers accountable for gambling with their safety: access to justice', updated_at = now()
   WHERE id = s.id;
  UPDATE pdx_pipeline_two_intake
     SET stance = 'support', decision = 'attached', review_status = 'approved', conflict = NULL, reasons = '[]'::jsonb,
         review_note = 'Switched workers card to support, attached the whistleblower quote, and replaced the press-release opening with his verbatim words.', reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'b4fa659b2f953095' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'bobby_scott'
     OR i.quote <> 'The last thing we need is a budget that we pass like the one we passed last night, showering massive tax cuts on the wealthy, the top 1 percent in corporations.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg60852/html/CHRG-119hhrg60852.htm' THEN
    RAISE EXCEPTION 'Review card b4fa659b2f953095 changed since review; nothing updated';
  END IF;
  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'bobby_scott' AND issue_key = 'lower_taxes' FOR UPDATE;
  IF i.decision = 'attached' AND i.review_status = 'approved' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'oppose' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card b4fa659b2f953095 is no longer pending; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'support' THEN
    RAISE EXCEPTION 'Existing card for bobby_scott|lower_taxes changed since review; nothing updated';
  END IF;
  UPDATE pdx_stated_positions
     SET stance = 'oppose', text = 'The last thing we need is a budget that we pass like the one we passed last night, showering massive tax cuts on the wealthy, the top 1 percent in corporations.', quote = 'The last thing we need is a budget that we pass like the one we passed last night, showering massive tax cuts on the wealthy, the top 1 percent in corporations.', source_url = 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg60852/html/CHRG-119hhrg60852.htm', source_label = 'GovInfo — House Committee on Education and Workforce, Unleashing America''s Workforce and Strengthening Our Economy, February 26, 2025', updated_at = now()
   WHERE id = s.id;
  UPDATE pdx_pipeline_two_intake
     SET stance = 'oppose', decision = 'attached', review_status = 'approved', conflict = NULL, reasons = '[]'::jsonb,
         review_note = 'Not a flip. Dropped the 2010 quote because that letter says he opposed any extension of the Bush-era tax cuts, including middle- and lower-income cuts. The remaining quote opposes tax cuts for the wealthy and corporations, so the card is oppose rather than mixed.', reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '8c786d9e01a8ef68' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'gary_palmer'
     OR i.quote <> 'So I just want to make the statement for the record we cannot do it with renewables.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg61790/html/CHRG-119hhrg61790.htm' THEN
    RAISE EXCEPTION 'Review card 8c786d9e01a8ef68 changed since review; nothing updated';
  END IF;
  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'gary_palmer' AND issue_key = 'climate_action' FOR UPDATE;
  IF i.decision = 'attached' AND i.review_status = 'approved' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'oppose' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card 8c786d9e01a8ef68 is no longer pending; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'support' THEN
    RAISE EXCEPTION 'Existing card for gary_palmer|climate_action changed since review; nothing updated';
  END IF;
  UPDATE pdx_stated_positions
     SET stance = 'oppose', text = 'This is basically a public relations effort to encourage other nations to reduce their greenhouse gas emissions.', quote = 'This is basically a public relations effort to encourage other nations to reduce their greenhouse gas emissions.', updated_at = now()
   WHERE id = s.id;
  UPDATE pdx_pipeline_two_intake
     SET stance = 'oppose', decision = 'attached', review_status = 'approved', conflict = NULL, reasons = '[]'::jsonb,
         review_note = 'Mislabel, not a flip. Switched climate action to oppose and kept both quotes.', reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'fb0dcf5e2392730c' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'sean_casten'
     OR i.quote <> 'It is also true that Section 202 and Section 203 of the CLARITY Act says that if you raise a security less than $200 million, you are exempted from those provisions. This Congress, this committee has opened a back door if that CLARITY Act becomes law.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg64154/html/CHRG-119hhrg64154.htm' THEN
    RAISE EXCEPTION 'Review card fb0dcf5e2392730c changed since review; nothing updated';
  END IF;
  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'sean_casten' AND issue_key = 'crypto_cbdc' FOR UPDATE;
  IF i.decision = 'attached' AND i.review_status = 'approved' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'oppose' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card fb0dcf5e2392730c is no longer pending; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'support' THEN
    RAISE EXCEPTION 'Existing card for sean_casten|crypto_cbdc changed since review; nothing updated';
  END IF;
  UPDATE pdx_stated_positions
     SET stance = 'oppose', text = 'It is also true that Section 202 and Section 203 of the CLARITY Act says that if you raise a security less than $200 million, you are exempted from those provisions. This Congress, this committee has opened a back door if that CLARITY Act becomes law.', quote = 'It is also true that Section 202 and Section 203 of the CLARITY Act says that if you raise a security less than $200 million, you are exempted from those provisions. This Congress, this committee has opened a back door if that CLARITY Act becomes law.', source_url = 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg64154/html/CHRG-119hhrg64154.htm', source_label = 'GovInfo — House Committee on Financial Services, Subcommittee on Capital Markets, Safeguarding Main Street: Combating Fraud and Exploitation in Our Capital Markets, April 15, 2026', updated_at = now()
   WHERE id = s.id;
  UPDATE pdx_pipeline_two_intake
     SET stance = 'oppose', decision = 'attached', review_status = 'approved', conflict = NULL, reasons = '[]'::jsonb,
         review_note = 'Mislabel, not a flip. Switched crypto card to oppose and replaced the press-release opening with his hearing words. The quoted letter is joint with Meeks and is not used as his sole quote.', reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'a042a8236668e799' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'scott_peters'
     OR i.quote <> 'Democrats know that we need more resources at the southern border.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-118hhrg55834/html/CHRG-118hhrg55834.htm' THEN
    RAISE EXCEPTION 'Review card a042a8236668e799 changed since review; nothing updated';
  END IF;
  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'scott_peters' AND issue_key = 'deportations' FOR UPDATE;
  IF s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'oppose' AND s.quote = 'That''s why I led introduction of the Protecting Sensitive Locations Act, which would bar immigration enforcement within 1,000 feet of schools, hospitals, and churches except in true emergencies.' THEN
    RETURN;
  END IF;
  IF s.id IS NOT NULL AND s.status = 'active' THEN
    RAISE EXCEPTION 'Existing card for scott_peters|deportations changed since review; nothing inserted';
  END IF;
  IF s.id IS NULL THEN
    INSERT INTO pdx_stated_positions
      (politician_id, issue_key, stance, text, source_url, source_label, confidence, strength,
       strong_count, weak_count, rules_version, status, provenance, evidence,
       pipeline_label, source_lane, quote, summary)
    VALUES
      ('scott_peters', 'deportations', 'oppose', 'That''s why I led introduction of the Protecting Sensitive Locations Act, which would bar immigration enforcement within 1,000 feet of schools, hospitals, and churches except in true emergencies.',
       'https://scottpeters.house.gov/press-releases/peters-statement-on-reported-ice-activity-near-san-diego-schools',
       'Source: official House page', 0.95, 'strong', 1, 0, 'pipeline-two-v1', 'active', 'pipeline', '[]'::jsonb,
       'pipeline_two', 'speech', 'That''s why I led introduction of the Protecting Sensitive Locations Act, which would bar immigration enforcement within 1,000 feet of schools, hospitals, and churches except in true emergencies.', 'That''s why I led introduction of the Protecting Sensitive Locations Act, which would bar immigration enforcement within 1,000 feet of schools, hospitals, and churches except in true emergencies.');
  ELSE
    UPDATE pdx_stated_positions
       SET stance = 'oppose', status = 'active', text = 'That''s why I led introduction of the Protecting Sensitive Locations Act, which would bar immigration enforcement within 1,000 feet of schools, hospitals, and churches except in true emergencies.', quote = 'That''s why I led introduction of the Protecting Sensitive Locations Act, which would bar immigration enforcement within 1,000 feet of schools, hospitals, and churches except in true emergencies.',
           source_url = 'https://scottpeters.house.gov/press-releases/peters-statement-on-reported-ice-activity-near-san-diego-schools',
           source_label = 'Source: official House page', pipeline_label = 'pipeline_two', updated_at = now()
     WHERE id = s.id;
  END IF;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '36ab750d2ab6318b' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'janelle_bynum'
     OR i.quote <> 'So our bill would make sure that low-risk, high-value ecosystem restoration projects will not get stuck in regulatory limbo just because FEMA''s flood maps are out of date.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg64153/html/CHRG-119hhrg64153.htm' THEN
    RAISE EXCEPTION 'Review card 36ab750d2ab6318b changed since review; nothing updated';
  END IF;
  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'janelle_bynum' AND issue_key = 'disaster_resilience' FOR UPDATE;
  IF i.decision = 'attached' AND i.review_status = 'approved' AND i.issue_key = 'disaster_resilience' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.issue_key <> 'permitting_reform' THEN
    RAISE EXCEPTION 'Review card 36ab750d2ab6318b is no longer the pending permitting review; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'support' THEN
    RAISE EXCEPTION 'Existing card for janelle_bynum|disaster_resilience changed since review; nothing updated';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET issue_key = 'disaster_resilience', stance = 'support', decision = 'attached', review_status = 'approved',
         conflict = NULL, reasons = '[]'::jsonb,
         review_note = 'Split from permitting reform. Attached the FEMA flood-maps quote to disaster resilience as support. The curated permitting-reform oppose card is unchanged.',
         reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '50547045dcda439f' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'raskin'
     OR i.quote <> 'It would be far more meaningful for us to be talking about comprehensive immigration reform.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63756/html/CHRG-119hhrg63756.htm' THEN
    RAISE EXCEPTION 'Review card 50547045dcda439f changed since review; nothing updated';
  END IF;
  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'raskin' AND issue_key = 'deportations' FOR UPDATE;
  IF s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'oppose' AND s.quote = 'Alas, this administration is focused on mass arrests, mass detention, and mass deportation that are dividing our country in unprecedented ways.' THEN
    RETURN;
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'mixed' THEN
    RAISE EXCEPTION 'Existing card for raskin|deportations changed since review; nothing updated';
  END IF;
  UPDATE pdx_stated_positions
     SET stance = 'oppose', text = 'Alas, this administration is focused on mass arrests, mass detention, and mass deportation that are dividing our country in unprecedented ways.', quote = 'Alas, this administration is focused on mass arrests, mass detention, and mass deportation that are dividing our country in unprecedented ways.',
         source_url = 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63454/html/CHRG-119hhrg63454.htm',
         source_label = 'GovInfo — House, The Human Toll Of Sanctuary Policies: Stories From Victims And Families, April 16, 2026',
         updated_at = now()
   WHERE id = s.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
  sid integer;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '0017ef8916656e31' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'aoc'
     OR i.quote <> 'Should this bubble pop, we should not be entertaining a bailout.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg61999/html/CHRG-119hhrg61999.htm' THEN
    RAISE EXCEPTION 'Review card 0017ef8916656e31 changed since review; nothing updated';
  END IF;
  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'aoc' AND issue_key = 'corporate_bailouts' FOR UPDATE;
  IF i.review_status = 'approved' AND i.issue_key = 'corporate_bailouts' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'support' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.issue_key <> 'cut_spending' THEN
    RAISE EXCEPTION 'Review card 0017ef8916656e31 is no longer pending; nothing published';
  END IF;
  IF s.id IS NOT NULL AND s.status = 'active' THEN
    RAISE EXCEPTION 'An active card already covers aoc|corporate_bailouts; nothing published';
  END IF;
  IF s.id IS NULL THEN
    INSERT INTO pdx_stated_positions
      (politician_id, issue_key, stance, text, source_url, source_label, confidence, strength,
       strong_count, weak_count, rules_version, status, provenance, evidence,
       pipeline_label, source_lane, quote, summary)
    VALUES
      ('aoc', 'corporate_bailouts', 'support', 'Should this bubble pop, we should not be entertaining a bailout.', i.source_url, COALESCE(i.source_label, 'Source'),
       i.confidence, 'strong', 1, 0, 'pipeline-two-v1', 'active', 'pipeline', '[]'::jsonb,
       'pipeline_two', i.source_lane, 'Should this bubble pop, we should not be entertaining a bailout.', 'Alexandria Ocasio-Cortez wants to refuse to bail out AI corporations if the AI bubble bursts.')
    RETURNING id INTO sid;
  ELSE
    UPDATE pdx_stated_positions
       SET stance = 'support', text = 'Should this bubble pop, we should not be entertaining a bailout.', summary = 'Alexandria Ocasio-Cortez wants to refuse to bail out AI corporations if the AI bubble bursts.',
           source_url = i.source_url, source_label = COALESCE(i.source_label, 'Source'),
           confidence = i.confidence, strength = 'strong', strong_count = 1, weak_count = 0,
           rules_version = 'pipeline-two-v1', status = 'active', provenance = 'pipeline',
           evidence = '[]'::jsonb, pipeline_label = 'pipeline_two', source_lane = i.source_lane,
           quote = 'Should this bubble pop, we should not be entertaining a bailout.', promoted_at = now(), updated_at = now()
     WHERE id = s.id
     RETURNING id INTO sid;
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET issue_key = 'corporate_bailouts', stance = 'support', decision = 'published', review_status = 'approved',
         conflict = NULL, reasons = '[]'::jsonb, stated_position_id = sid,
         review_note = 'Published on the new corporate_bailouts key as support, meaning opposition to taxpayer bailouts. The curated cut_spending oppose card is unchanged.', reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
  e pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '650f68b010eac3e2' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'jahana_hayes'
     OR i.quote <> 'You, Madam Secretary, are actually making the argument for the role of the Department, not to dictate local curriculum instruction or instructional materials, but to make sure that those things are carried out by the Department.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63055/html/CHRG-119hhrg63055.htm' THEN
    RAISE EXCEPTION 'Review card 650f68b010eac3e2 changed since review; nothing updated';
  END IF;
  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'jahana_hayes' AND issue_key = 'states_federal_power' FOR UPDATE;
  SELECT * INTO e FROM pdx_stated_positions
   WHERE politician_id = 'jahana_hayes' AND issue_key = 'education_dept' FOR UPDATE;
  IF i.decision = 'attached' AND i.review_status = 'approved' AND i.stance = 'support' AND e.id IS NOT NULL AND e.status = 'active' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card 650f68b010eac3e2 is no longer pending; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'support' THEN
    RAISE EXCEPTION 'Existing card for jahana_hayes|states_federal_power changed since review; nothing updated';
  END IF;
  IF e.id IS NULL THEN
    INSERT INTO pdx_stated_positions
      (politician_id, issue_key, stance, text, source_url, source_label, confidence, strength,
       strong_count, weak_count, rules_version, status, provenance, evidence,
       pipeline_label, source_lane, quote, summary)
    VALUES
      ('jahana_hayes', 'education_dept', 'support', 'You, Madam Secretary, are actually making the argument for the role of the Department, not to dictate local curriculum instruction or instructional materials, but to make sure that those things are carried out by the Department.', i.source_url, COALESCE(i.source_label, 'Source'),
       i.confidence, 'strong', 1, 0, 'pipeline-two-v1', 'active', 'pipeline', '[]'::jsonb,
       'pipeline_two', i.source_lane, 'You, Madam Secretary, are actually making the argument for the role of the Department, not to dictate local curriculum instruction or instructional materials, but to make sure that those things are carried out by the Department.', 'You, Madam Secretary, are actually making the argument for the role of the Department, not to dictate local curriculum instruction or instructional materials, but to make sure that those things are carried out by the Department.');
  ELSIF e.status = 'withdrawn' THEN
    UPDATE pdx_stated_positions
       SET stance = 'support', status = 'active', text = 'You, Madam Secretary, are actually making the argument for the role of the Department, not to dictate local curriculum instruction or instructional materials, but to make sure that those things are carried out by the Department.', quote = 'You, Madam Secretary, are actually making the argument for the role of the Department, not to dictate local curriculum instruction or instructional materials, but to make sure that those things are carried out by the Department.', updated_at = now()
     WHERE id = e.id;
  ELSIF e.stance <> 'support' THEN
    RAISE EXCEPTION 'Existing card for jahana_hayes|education_dept changed since review; nothing updated';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET stance = 'support', decision = 'attached', review_status = 'approved', conflict = NULL, reasons = '[]'::jsonb,
         review_note = 'One sentence, two topics. Attached as support on states_federal_power, and the same quote is the education_dept support card. The February 2026 Connecticut curriculum quote stays on states_federal_power.',
         reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  pub pdx_stated_positions%ROWTYPE;
  st pdx_stated_positions%ROWTYPE;
  edu pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '06e3f99b89439f9f' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'mark_harris'
     OR i.quote <> 'It very clearly says--let me just quote it for the record, ``The Secretary of Education, shall to the maximum extent appropriate and permitted by law, take all necessary steps to facilitate the closure of the Department of Education and return authority over education to the states and local communities, while ensuring the effective and uninterrupted delivery of services, programs and benefits on which Americans rely.'''' It seems that Congress is the one out of line with the Constitution in establishing a Department of Education in the first place, and I for one happen to agree 100 percent with you and President Trump that we must send education back to our states.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63055/html/CHRG-119hhrg63055.htm' THEN
    RAISE EXCEPTION 'Review card 06e3f99b89439f9f changed since review; nothing updated';
  END IF;
  SELECT * INTO pub FROM pdx_stated_positions WHERE politician_id = 'mark_harris' AND issue_key = 'public_schools' FOR UPDATE;
  SELECT * INTO st FROM pdx_stated_positions WHERE politician_id = 'mark_harris' AND issue_key = 'states_federal_power' FOR UPDATE;
  SELECT * INTO edu FROM pdx_stated_positions WHERE politician_id = 'mark_harris' AND issue_key = 'education_dept' FOR UPDATE;
  IF i.review_status = 'approved' AND i.issue_key = 'education_dept' AND edu.id IS NOT NULL AND edu.status = 'active' AND edu.stance = 'oppose' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.issue_key <> 'public_schools' THEN
    RAISE EXCEPTION 'Review card 06e3f99b89439f9f is no longer pending; nothing updated';
  END IF;
  IF pub.id IS NULL OR pub.status <> 'active' OR pub.stance <> 'support' THEN
    RAISE EXCEPTION 'Existing card for mark_harris|public_schools changed since review; nothing updated';
  END IF;
  IF st.id IS NULL OR st.status <> 'active' OR st.stance <> 'support' THEN
    RAISE EXCEPTION 'Existing card for mark_harris|states_federal_power changed since review; nothing updated';
  END IF;
  UPDATE pdx_stated_positions SET status = 'withdrawn', updated_at = now() WHERE id = pub.id;
  UPDATE pdx_stated_positions
     SET quote = 'It seems that Congress is the one out of line with the Constitution in establishing a Department of Education in the first place, and I for one happen to agree 100 percent with you and President Trump that we must send education back to our states.', text = 'It seems that Congress is the one out of line with the Constitution in establishing a Department of Education in the first place, and I for one happen to agree 100 percent with you and President Trump that we must send education back to our states.', stance = 'support', updated_at = now()
   WHERE id = st.id;
  IF edu.id IS NULL THEN
    INSERT INTO pdx_stated_positions
      (politician_id, issue_key, stance, text, source_url, source_label, confidence, strength,
       strong_count, weak_count, rules_version, status, provenance, evidence,
       pipeline_label, source_lane, quote, summary)
    VALUES
      ('mark_harris', 'education_dept', 'oppose', 'It seems that Congress is the one out of line with the Constitution in establishing a Department of Education in the first place, and I for one happen to agree 100 percent with you and President Trump that we must send education back to our states.', i.source_url, COALESCE(i.source_label, 'Source'),
       i.confidence, 'strong', 1, 0, 'pipeline-two-v1', 'active', 'pipeline', '[]'::jsonb,
       'pipeline_two', i.source_lane, 'It seems that Congress is the one out of line with the Constitution in establishing a Department of Education in the first place, and I for one happen to agree 100 percent with you and President Trump that we must send education back to our states.', 'It seems that Congress is the one out of line with the Constitution in establishing a Department of Education in the first place, and I for one happen to agree 100 percent with you and President Trump that we must send education back to our states.');
  ELSE
    UPDATE pdx_stated_positions
       SET stance = 'oppose', status = 'active', text = 'It seems that Congress is the one out of line with the Constitution in establishing a Department of Education in the first place, and I for one happen to agree 100 percent with you and President Trump that we must send education back to our states.', quote = 'It seems that Congress is the one out of line with the Constitution in establishing a Department of Education in the first place, and I for one happen to agree 100 percent with you and President Trump that we must send education back to our states.', updated_at = now()
     WHERE id = edu.id;
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET issue_key = 'education_dept', stance = 'oppose', quote = 'It seems that Congress is the one out of line with the Constitution in establishing a Department of Education in the first place, and I for one happen to agree 100 percent with you and President Trump that we must send education back to our states.', decision = 'published', review_status = 'approved',
         conflict = NULL, reasons = '[]'::jsonb,
         review_note = 'Used only his own sentences, not the executive-order text he read aloud. Published education_dept oppose, kept states_federal_power support with those sentences, and withdrew the public_schools card that quoted the NEA release.',
         reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  g pdx_stated_positions%ROWTYPE;
  e pdx_stated_positions%ROWTYPE;
  sid integer;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '7fc1231bde211d53' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'bobby_scott'
     OR i.quote <> 'Handcuffs on teachers when whatever handcuffs there may be are locally imposed, not on Federal Government.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63055/html/CHRG-119hhrg63055.htm' THEN
    RAISE EXCEPTION 'Review card 7fc1231bde211d53 changed since review; nothing updated';
  END IF;
  SELECT * INTO g FROM pdx_stated_positions WHERE politician_id = 'bobby_scott' AND issue_key = 'gov_regulation' FOR UPDATE;
  SELECT * INTO e FROM pdx_stated_positions WHERE politician_id = 'bobby_scott' AND issue_key = 'education_dept' FOR UPDATE;
  IF i.review_status = 'approved' AND i.issue_key = 'education_dept' AND e.id IS NOT NULL AND e.status = 'active' AND e.stance = 'support' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.issue_key <> 'gov_regulation' THEN
    RAISE EXCEPTION 'Review card 7fc1231bde211d53 is no longer pending; nothing updated';
  END IF;
  IF g.id IS NULL OR g.status <> 'active' OR g.stance <> 'support' THEN
    RAISE EXCEPTION 'Existing card for bobby_scott|gov_regulation changed since review; nothing updated';
  END IF;
  IF e.id IS NOT NULL AND e.status = 'active' THEN
    RAISE EXCEPTION 'An active card already covers bobby_scott|education_dept; nothing published';
  END IF;
  IF e.id IS NULL THEN
    INSERT INTO pdx_stated_positions
      (politician_id, issue_key, stance, text, source_url, source_label, confidence, strength,
       strong_count, weak_count, rules_version, status, provenance, evidence,
       pipeline_label, source_lane, quote, summary)
    VALUES
      ('bobby_scott', 'education_dept', 'support', 'Handcuffs on teachers when whatever handcuffs there may be are locally imposed, not on Federal Government.', i.source_url, COALESCE(i.source_label, 'Source'),
       i.confidence, 'strong', 1, 0, 'pipeline-two-v1', 'active', 'pipeline', '[]'::jsonb,
       'pipeline_two', i.source_lane, 'Handcuffs on teachers when whatever handcuffs there may be are locally imposed, not on Federal Government.', 'Handcuffs on teachers when whatever handcuffs there may be are locally imposed, not on Federal Government.')
    RETURNING id INTO sid;
  ELSE
    UPDATE pdx_stated_positions
       SET stance = 'support', status = 'active', text = 'Handcuffs on teachers when whatever handcuffs there may be are locally imposed, not on Federal Government.', quote = 'Handcuffs on teachers when whatever handcuffs there may be are locally imposed, not on Federal Government.', updated_at = now()
     WHERE id = e.id RETURNING id INTO sid;
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET issue_key = 'education_dept', stance = 'support', decision = 'published', review_status = 'approved',
         conflict = NULL, reasons = '[]'::jsonb, stated_position_id = sid,
         review_note = 'gov_regulation stays support and this quote is not attached there. Published the handcuffs quote on education_dept as support.',
         reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  d pdx_stated_positions%ROWTYPE;
  t pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'd1eb232a1cff7e08' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'yassamin_ansari'
     OR i.quote <> 'During the failed Minnesota immigration blitz that resulted in the murders of Alex Pretti and Renee Good, new Federal gun and drug prosecution fell from 77 cases to eight cases compared with the same months a year earlier, which is absolutely unacceptable.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63745/html/CHRG-119hhrg63745.htm' THEN
    RAISE EXCEPTION 'Review card d1eb232a1cff7e08 changed since review; nothing updated';
  END IF;
  SELECT * INTO d FROM pdx_stated_positions WHERE politician_id = 'yassamin_ansari' AND issue_key = 'deportations' FOR UPDATE;
  SELECT * INTO t FROM pdx_stated_positions WHERE politician_id = 'yassamin_ansari' AND issue_key = 'tough_on_crime' FOR UPDATE;
  IF i.decision = 'attached' AND i.review_status = 'approved' AND i.issue_key = 'deportations' AND t.id IS NOT NULL AND t.status = 'active' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.issue_key <> 'border_security' THEN
    RAISE EXCEPTION 'Review card d1eb232a1cff7e08 is no longer pending; nothing updated';
  END IF;
  IF d.id IS NULL OR d.status <> 'active' OR d.stance <> 'oppose' THEN
    RAISE EXCEPTION 'Existing card for yassamin_ansari|deportations changed since review; nothing updated';
  END IF;
  IF t.id IS NULL THEN
    INSERT INTO pdx_stated_positions
      (politician_id, issue_key, stance, text, source_url, source_label, confidence, strength,
       strong_count, weak_count, rules_version, status, provenance, evidence,
       pipeline_label, source_lane, quote, summary)
    VALUES
      ('yassamin_ansari', 'tough_on_crime', 'support', 'During the failed Minnesota immigration blitz that resulted in the murders of Alex Pretti and Renee Good, new Federal gun and drug prosecution fell from 77 cases to eight cases compared with the same months a year earlier, which is absolutely unacceptable.', i.source_url, COALESCE(i.source_label, 'Source'),
       i.confidence, 'strong', 1, 0, 'pipeline-two-v1', 'active', 'pipeline', '[]'::jsonb,
       'pipeline_two', i.source_lane, 'During the failed Minnesota immigration blitz that resulted in the murders of Alex Pretti and Renee Good, new Federal gun and drug prosecution fell from 77 cases to eight cases compared with the same months a year earlier, which is absolutely unacceptable.', 'During the failed Minnesota immigration blitz that resulted in the murders of Alex Pretti and Renee Good, new Federal gun and drug prosecution fell from 77 cases to eight cases compared with the same months a year earlier, which is absolutely unacceptable.');
  ELSIF t.status <> 'active' OR t.stance <> 'support' THEN
    UPDATE pdx_stated_positions
       SET stance = 'support', status = 'active', text = 'During the failed Minnesota immigration blitz that resulted in the murders of Alex Pretti and Renee Good, new Federal gun and drug prosecution fell from 77 cases to eight cases compared with the same months a year earlier, which is absolutely unacceptable.', quote = 'During the failed Minnesota immigration blitz that resulted in the murders of Alex Pretti and Renee Good, new Federal gun and drug prosecution fell from 77 cases to eight cases compared with the same months a year earlier, which is absolutely unacceptable.', updated_at = now()
     WHERE id = t.id;
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET issue_key = 'deportations', stance = 'oppose', decision = 'attached', review_status = 'approved',
         conflict = NULL, reasons = '[]'::jsonb,
         review_note = 'Split. The same sentence is attached to deportations as oppose, and it is the tough_on_crime support card. The border_security card is unchanged.',
         reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'ac8811079d447c75' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'ann_wagner'
     OR i.quote <> 'Financial Exploitation Prevention Act that I have authored and sponsored in other previous Congresses is absolutely vital that we make this into law'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg64154/html/CHRG-119hhrg64154.htm' THEN
    RAISE EXCEPTION 'Review card ac8811079d447c75 changed since review; nothing updated';
  END IF;
  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'ann_wagner' AND issue_key = 'financial_regulation' FOR UPDATE;
  IF i.decision = 'attached' AND i.review_status = 'approved' AND i.stance = 'support' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card ac8811079d447c75 is no longer pending; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'support' THEN
    RAISE EXCEPTION 'Existing card for ann_wagner|financial_regulation changed since review; nothing updated';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET stance = 'support', decision = 'attached', review_status = 'approved', conflict = NULL, reasons = '[]'::jsonb,
         review_note = 'Kept financial regulation at support and attached the Financial Exploitation Prevention Act quote as extra proof. The incoming oppose label was not used.', reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '0f8dc123ba06a455' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'troy_downing'
     OR i.quote <> 'If you can actually delay that and take care of it, it is very helpful.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg64154/html/CHRG-119hhrg64154.htm' THEN
    RAISE EXCEPTION 'Review card 0f8dc123ba06a455 changed since review; nothing updated';
  END IF;
  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'troy_downing' AND issue_key = 'financial_regulation' FOR UPDATE;
  IF i.decision = 'attached' AND i.review_status = 'approved' AND i.stance = 'support' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Review card 0f8dc123ba06a455 is no longer pending; nothing updated';
  END IF;
  IF s.id IS NULL OR s.status <> 'active' OR s.stance <> 'support' THEN
    RAISE EXCEPTION 'Existing card for troy_downing|financial_regulation changed since review; nothing updated';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET quote = 'Well, I appreciate you saying that because that was something that we have some pretty strong delay-and-report laws in Montana. One of the issues that I ran into as a regulator is the training for folks to actually use those, because the rules there were pretty simple. As long as you had procedures in place and had minimal training, then you could keep yourself out of liability and do that. As most people in this room know, once the money is out the door, it is out the door. If you can actually delay that and take care of it, it is very helpful.', stance = 'support', decision = 'attached', review_status = 'approved', conflict = NULL, reasons = '[]'::jsonb,
         review_note = 'Kept financial regulation at support and attached the fuller Montana delay-and-report quote, not the fragment.', reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
  sid integer;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '56e55290a5c09120' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'rand_paul'
     OR i.quote <> 'Now we need to hear from the Secret Service agents responsible for security that day.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-118shrg56406/html/CHRG-118shrg56406.htm' THEN
    RAISE EXCEPTION 'Review card 56e55290a5c09120 changed since review; nothing updated';
  END IF;
  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'rand_paul' AND issue_key = 'congress_oversight' FOR UPDATE;
  IF i.decision = 'published' AND i.review_status = 'approved' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'support' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card 56e55290a5c09120 is no longer pending; nothing published';
  END IF;
  IF s.id IS NOT NULL AND s.status = 'active' THEN
    RAISE EXCEPTION 'An active card already covers rand_paul|congress_oversight; nothing published';
  END IF;
  IF s.id IS NULL THEN
    INSERT INTO pdx_stated_positions
      (politician_id, issue_key, stance, text, source_url, source_label, confidence, strength,
       strong_count, weak_count, rules_version, status, provenance, evidence,
       pipeline_label, source_lane, quote, summary)
    VALUES
      ('rand_paul', 'congress_oversight', 'support', 'Now we need to hear from the Secret Service agents responsible for security that day.', i.source_url, COALESCE(i.source_label, 'Source'),
       i.confidence, 'strong', 1, 0, 'pipeline-two-v1', 'active', 'pipeline', '[]'::jsonb,
       'pipeline_two', i.source_lane, 'Now we need to hear from the Secret Service agents responsible for security that day.', 'Rand Paul supports secret service agents on duty that day to testify to Congress.')
    RETURNING id INTO sid;
  ELSE
    UPDATE pdx_stated_positions
       SET stance = 'support', text = 'Now we need to hear from the Secret Service agents responsible for security that day.', summary = 'Rand Paul supports secret service agents on duty that day to testify to Congress.',
           source_url = i.source_url, source_label = COALESCE(i.source_label, 'Source'),
           confidence = i.confidence, strength = 'strong', status = 'active', provenance = 'pipeline',
           pipeline_label = 'pipeline_two', source_lane = i.source_lane, quote = 'Now we need to hear from the Secret Service agents responsible for security that day.',
           promoted_at = now(), updated_at = now()
     WHERE id = s.id
     RETURNING id INTO sid;
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET decision = 'published', review_status = 'approved', conflict = NULL, reasons = '[]'::jsonb,
         stated_position_id = sid, review_note = 'Approved as a fresh support card, replacing the withdrawn card that had blocked it.',
         reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
  sid integer;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '976126c9111185d3' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'stephanie_bice'
     OR i.quote <> 'Furthermore, priority access will be given to States using voter-verifiable paper ballots, States requiring voter ID to an election official when obtaining a ballot, and States that use resources to ensure that only American citizens are voting in our elections.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63800/html/CHRG-119hhrg63800.htm' THEN
    RAISE EXCEPTION 'Review card 976126c9111185d3 changed since review; nothing updated';
  END IF;
  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'stephanie_bice' AND issue_key = 'voter_id' FOR UPDATE;
  IF i.decision = 'published' AND i.review_status = 'approved' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'support' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card 976126c9111185d3 is no longer pending; nothing published';
  END IF;
  IF s.id IS NOT NULL AND s.status = 'active' THEN
    RAISE EXCEPTION 'An active card already covers stephanie_bice|voter_id; nothing published';
  END IF;
  IF s.id IS NULL THEN
    INSERT INTO pdx_stated_positions
      (politician_id, issue_key, stance, text, source_url, source_label, confidence, strength,
       strong_count, weak_count, rules_version, status, provenance, evidence,
       pipeline_label, source_lane, quote, summary)
    VALUES
      ('stephanie_bice', 'voter_id', 'support', 'Furthermore, priority access will be given to States using voter-verifiable paper ballots, States requiring voter ID to an election official when obtaining a ballot, and States that use resources to ensure that only American citizens are voting in our elections.', i.source_url, COALESCE(i.source_label, 'Source'),
       i.confidence, 'strong', 1, 0, 'pipeline-two-v1', 'active', 'pipeline', '[]'::jsonb,
       'pipeline_two', i.source_lane, 'Furthermore, priority access will be given to States using voter-verifiable paper ballots, States requiring voter ID to an election official when obtaining a ballot, and States that use resources to ensure that only American citizens are voting in our elections.', 'Stephanie Bice wants to prioritize election security funds for states requiring voter ID.')
    RETURNING id INTO sid;
  ELSE
    UPDATE pdx_stated_positions
       SET stance = 'support', text = 'Furthermore, priority access will be given to States using voter-verifiable paper ballots, States requiring voter ID to an election official when obtaining a ballot, and States that use resources to ensure that only American citizens are voting in our elections.', summary = 'Stephanie Bice wants to prioritize election security funds for states requiring voter ID.',
           source_url = i.source_url, source_label = COALESCE(i.source_label, 'Source'),
           confidence = i.confidence, strength = 'strong', status = 'active', provenance = 'pipeline',
           pipeline_label = 'pipeline_two', source_lane = i.source_lane, quote = 'Furthermore, priority access will be given to States using voter-verifiable paper ballots, States requiring voter ID to an election official when obtaining a ballot, and States that use resources to ensure that only American citizens are voting in our elections.',
           promoted_at = now(), updated_at = now()
     WHERE id = s.id
     RETURNING id INTO sid;
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET decision = 'published', review_status = 'approved', conflict = NULL, reasons = '[]'::jsonb,
         stated_position_id = sid, review_note = 'Approved as a fresh support card.',
         reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
  sid integer;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'b58fe1f6eade56ec' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'yassamin_ansari'
     OR i.quote <> 'If you want a ballroom that works, here is what it should stand for. Ban on assault weapons, accountability for gun manufacturers, licensing requirements for gun owners, limits on high-capacity magazines, red flag laws to stop tragedies before they happen, oversight of gun sales, our kids safe in schools and public spaces, mental health support, and community violence prevention.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119hhrg63745/html/CHRG-119hhrg63745.htm' THEN
    RAISE EXCEPTION 'Review card b58fe1f6eade56ec changed since review; nothing updated';
  END IF;
  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'yassamin_ansari' AND issue_key = 'health_mental' FOR UPDATE;
  IF i.decision = 'published' AND i.review_status = 'approved' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'support' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card b58fe1f6eade56ec is no longer pending; nothing published';
  END IF;
  IF s.id IS NOT NULL AND s.status = 'active' THEN
    RAISE EXCEPTION 'An active card already covers yassamin_ansari|health_mental; nothing published';
  END IF;
  IF s.id IS NULL THEN
    INSERT INTO pdx_stated_positions
      (politician_id, issue_key, stance, text, source_url, source_label, confidence, strength,
       strong_count, weak_count, rules_version, status, provenance, evidence,
       pipeline_label, source_lane, quote, summary)
    VALUES
      ('yassamin_ansari', 'health_mental', 'support', 'If you want a ballroom that works, here is what it should stand for. Ban on assault weapons, accountability for gun manufacturers, licensing requirements for gun owners, limits on high-capacity magazines, red flag laws to stop tragedies before they happen, oversight of gun sales, our kids safe in schools and public spaces, mental health support, and community violence prevention.', i.source_url, COALESCE(i.source_label, 'Source'),
       i.confidence, 'strong', 1, 0, 'pipeline-two-v1', 'active', 'pipeline', '[]'::jsonb,
       'pipeline_two', i.source_lane, 'If you want a ballroom that works, here is what it should stand for. Ban on assault weapons, accountability for gun manufacturers, licensing requirements for gun owners, limits on high-capacity magazines, red flag laws to stop tragedies before they happen, oversight of gun sales, our kids safe in schools and public spaces, mental health support, and community violence prevention.', 'Yassamin Ansari wants to expand mental health support and community violence prevention to save lives.')
    RETURNING id INTO sid;
  ELSE
    UPDATE pdx_stated_positions
       SET stance = 'support', text = 'If you want a ballroom that works, here is what it should stand for. Ban on assault weapons, accountability for gun manufacturers, licensing requirements for gun owners, limits on high-capacity magazines, red flag laws to stop tragedies before they happen, oversight of gun sales, our kids safe in schools and public spaces, mental health support, and community violence prevention.', summary = 'Yassamin Ansari wants to expand mental health support and community violence prevention to save lives.',
           source_url = i.source_url, source_label = COALESCE(i.source_label, 'Source'),
           confidence = i.confidence, strength = 'strong', status = 'active', provenance = 'pipeline',
           pipeline_label = 'pipeline_two', source_lane = i.source_lane, quote = 'If you want a ballroom that works, here is what it should stand for. Ban on assault weapons, accountability for gun manufacturers, licensing requirements for gun owners, limits on high-capacity magazines, red flag laws to stop tragedies before they happen, oversight of gun sales, our kids safe in schools and public spaces, mental health support, and community violence prevention.',
           promoted_at = now(), updated_at = now()
     WHERE id = s.id
     RETURNING id INTO sid;
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET decision = 'published', review_status = 'approved', conflict = NULL, reasons = '[]'::jsonb,
         stated_position_id = sid, review_note = 'Approved as support. Same sentence as the gun_safety card: one quote record used for two topics, not a duplicate intake row.',
         reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
  sid integer;
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '1fc67ed1b2c12f85' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'schmitt'
     OR i.quote <> 'Given his mental incapacity, the American people deserve to know who was running the country the last 4 years.'
     OR i.source_url <> 'https://www.govinfo.gov/content/pkg/CHRG-119shrg61845/html/CHRG-119shrg61845.htm' THEN
    RAISE EXCEPTION 'Review card 1fc67ed1b2c12f85 changed since review; nothing updated';
  END IF;
  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'schmitt' AND issue_key = 'gov_transparency' FOR UPDATE;
  IF i.decision = 'published' AND i.review_status = 'approved' AND s.id IS NOT NULL AND s.status = 'active' AND s.stance = 'support' THEN
    RETURN;
  END IF;
  IF i.decision <> 'review' OR i.review_status <> 'pending' OR i.stance <> 'support' THEN
    RAISE EXCEPTION 'Review card 1fc67ed1b2c12f85 is no longer pending; nothing published';
  END IF;
  IF s.id IS NOT NULL AND s.status = 'active' THEN
    RAISE EXCEPTION 'An active card already covers schmitt|gov_transparency; nothing published';
  END IF;
  IF s.id IS NULL THEN
    INSERT INTO pdx_stated_positions
      (politician_id, issue_key, stance, text, source_url, source_label, confidence, strength,
       strong_count, weak_count, rules_version, status, provenance, evidence,
       pipeline_label, source_lane, quote, summary)
    VALUES
      ('schmitt', 'gov_transparency', 'support', 'Given his mental incapacity, the American people deserve to know who was running the country the last 4 years.', i.source_url, COALESCE(i.source_label, 'Source'),
       i.confidence, 'strong', 1, 0, 'pipeline-two-v1', 'active', 'pipeline', '[]'::jsonb,
       'pipeline_two', i.source_lane, 'Given his mental incapacity, the American people deserve to know who was running the country the last 4 years.', 'Eric Schmitt supports the public told who was running the country during Biden''s decline.')
    RETURNING id INTO sid;
  ELSE
    UPDATE pdx_stated_positions
       SET stance = 'support', text = 'Given his mental incapacity, the American people deserve to know who was running the country the last 4 years.', summary = 'Eric Schmitt supports the public told who was running the country during Biden''s decline.',
           source_url = i.source_url, source_label = COALESCE(i.source_label, 'Source'),
           confidence = i.confidence, strength = 'strong', status = 'active', provenance = 'pipeline',
           pipeline_label = 'pipeline_two', source_lane = i.source_lane, quote = 'Given his mental incapacity, the American people deserve to know who was running the country the last 4 years.',
           promoted_at = now(), updated_at = now()
     WHERE id = s.id
     RETURNING id INTO sid;
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET decision = 'published', review_status = 'approved', conflict = NULL, reasons = '[]'::jsonb,
         stated_position_id = sid, review_note = 'Approved as a fresh support card.',
         reviewed_by = 'owner review decisions', reviewed_at = now(), updated_at = now()
   WHERE id = i.id;
END $$;
