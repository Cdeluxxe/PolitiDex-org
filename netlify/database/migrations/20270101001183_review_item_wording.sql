-- Review-item wording fixes, Jan. 1, 2027.
-- 1. Newsom redistricting card 743d936b2b9d5aa7: keep topic and support.
--    Replace the summary that added "to give Republicans more seats", which the
--    quote does not say, and retitle the intake row.
-- 2. Trump gov_transparency supporting quote e4645902b81ec9ce: add Lex Fridman's
--    question as labeled interviewer context on the source label. The scored
--    quote stays Trump's own words.
-- 3. Twenty-one review cards whose title or summary disagreed with the topic
--    direction: rewrite title and summary to match that direction. Decisions
--    stay pending for the curator.
-- Six of those cards may also have the wording written by migration 1104
-- (pipeline_two_plain_summaries); both known versions are accepted.
-- Guarded to the recorded rows. Safe to rerun. A database without these rows
-- is unchanged. A row that no longer matches the recorded state stops the
-- migration without changing anything.

DO $$
DECLARE
  n integer;
  i pdx_pipeline_two_intake%ROWTYPE;
  s pdx_stated_positions%ROWTYPE;
  new_summary text := 'Gavin Newsom criticizes a Texas redistricting effort that he says is meant to gain five congressional seats and rig the midterm elections.';
  old_summary text := 'Gavin Newsom criticizes the partisan redrawing of Texas congressional districts to give Republicans more seats.';
  new_title text := 'Opposes Partisan Redistricting in Texas';
  old_title text := 'Partisan Redistricting';
  quote text := 'they''re going through a redistricting thing to basically get five more seats for the midterms because they''re likely to lose the midterms and Trump is likely to lose power unless they can change the districts and rig the game.';
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = '743d936b2b9d5aa7' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT * INTO s FROM pdx_stated_positions
   WHERE politician_id = 'gavin_newsom' AND issue_key = 'redistricting_gerrymandering'
   FOR UPDATE;

  IF i.decision = 'published' AND i.title = new_title AND i.summary = new_summary
     AND s.id IS NOT NULL AND s.text = new_summary THEN
    RETURN;
  END IF;

  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'gavin_newsom'
     OR i.issue_key <> 'redistricting_gerrymandering' OR i.stance <> 'support'
     OR i.quote <> quote
     OR i.source_url <> 'https://youtu.be/1NLoTuRR3hE?t=4204'
     OR i.decision <> 'published'
     OR COALESCE(i.title, '') <> old_title
     OR COALESCE(i.summary, '') <> old_summary THEN
    RAISE EXCEPTION 'Newsom redistricting intake row changed since review; nothing updated';
  END IF;

  IF s.id IS NULL OR s.status <> 'active' OR s.pipeline_label <> 'pipeline_two'
     OR s.stance <> 'support' OR s.text <> old_summary
     OR s.source_url <> 'https://youtu.be/1NLoTuRR3hE?t=4204' THEN
    RAISE EXCEPTION 'Newsom redistricting live card changed since review; nothing updated';
  END IF;

  UPDATE pdx_stated_positions
     SET text = new_summary, summary = new_summary, updated_at = now()
   WHERE id = s.id;

  UPDATE pdx_pipeline_two_intake
     SET title = new_title, summary = new_summary, updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  i pdx_pipeline_two_intake%ROWTYPE;
  old_label text := 'YouTube, Lex Fridman Podcast #442: Donald Trump Interview, Sep. 3, 2024, at 43:57';
  new_label text := 'YouTube, Lex Fridman Podcast #442: Donald Trump Interview, Sep. 3, 2024, at 43:57. Interviewer context (not scored): Lex Fridman asked, "A lot of people are very interested in the footage of UFOs. The Pentagon has released a few videos and there''s been anecdotal reports from fighter pilots. So a lot of people wanna know, will you help push the Pentagon to release more footage, which a lot of people claim is available."';
  quote text := 'Oh yeah, sure, I''ll do that. I would do that. I''d love to do that.';
BEGIN
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = 'e4645902b81ec9ce' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF i.source_label = new_label AND i.quote = quote THEN
    RETURN;
  END IF;
  IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> 'trump'
     OR i.issue_key <> 'gov_transparency' OR i.stance <> 'support'
     OR i.quote <> quote
     OR i.source_url <> 'https://youtu.be/qCbfTN-caFI?t=2637'
     OR i.decision <> 'attached'
     OR COALESCE(i.source_label, '') <> old_label THEN
    RAISE EXCEPTION 'Trump gov_transparency supporting quote changed since review; nothing updated';
  END IF;
  UPDATE pdx_pipeline_two_intake
     SET source_label = new_label, updated_at = now()
   WHERE id = i.id;
END $$;

DO $$
DECLARE
  c record;
  i pdx_pipeline_two_intake%ROWTYPE;
BEGIN
  FOR c IN
    SELECT * FROM (VALUES
      ('ab093350c84efbca', 'lateefah_simon', 'gov_services', 'support', 'Opposes using fraud concerns to justify gutting the social safety net', 'Lateefah Simon opposes using fraud concerns to justify gutting the social safety net.', 'Supports protecting the social safety net from cuts justified as fraud concerns', 'Lateefah Simon supports protecting the social safety net from cuts justified as fraud concerns.', 'Lateefah Simon opposes using fraud concerns to justify gutting the social safety net.'),
      ('d6339937f1ec1ded', 'lateefah_simon', 'healthcare', 'support', 'Criticizes One Big Beautiful Bill cuts expected to cost 450,000 Ohioans health coverage', 'Lateefah Simon opposes one big beautiful bill cuts expected to cost 450,000 ohioans health coverage.', 'Supports protecting health coverage from One Big Beautiful Bill cuts', 'Lateefah Simon supports protecting health coverage from cuts in the One Big Beautiful Bill.', 'Lateefah Simon opposes one big beautiful bill cuts expected to cost 450,000 ohioans health coverage.'),
      ('de4a667db28d9dd1', 'lateefah_simon', 'wealth_inequality_tax_fairness', 'support', 'Criticizes cutting Medicaid and other aid to fund tax cuts for the wealthiest', 'Lateefah Simon opposes cutting Medicaid and other aid to fund tax cuts for the wealthiest.', 'Supports fairer taxes and opposes cutting aid to fund tax cuts for the wealthiest', 'Lateefah Simon supports fairer taxes and opposes cutting Medicaid and other aid to fund tax cuts for the wealthiest.', 'Lateefah Simon opposes cutting Medicaid and other aid to fund tax cuts for the wealthiest.'),
      ('bec0b7af90fb115f', 'lateefah_simon', 'snap_benefits', 'support', 'Criticizes One Big Beautiful Bill cuts to SNAP and other basic-needs programs', 'Lateefah Simon opposes one big beautiful bill cuts to SNAP and other basic-needs programs.', 'Supports protecting SNAP and other basic-needs programs from One Big Beautiful Bill cuts', 'Lateefah Simon supports protecting SNAP and other basic-needs programs from cuts in the One Big Beautiful Bill.', 'Lateefah Simon opposes one big beautiful bill cuts to SNAP and other basic-needs programs.'),
      ('61c0554803fc0c02', 'nickie_antonio', 'wealth_inequality_tax_fairness', 'support', 'Criticizes Ohio Republicans for prioritizing handouts to the wealthy over working families', 'Nickie Antonio opposes Ohio Republicans for prioritizing handouts to the wealthy over working families.', 'Supports putting working families ahead of tax breaks for the wealthy', 'Nickie Antonio supports putting working families ahead of tax breaks for the wealthy.', 'Nickie Antonio opposes Ohio Republicans for prioritizing handouts to the wealthy over working families.'),
      ('042ce40fbba118c1', 'nydia_velazquez', 'audit_spending', 'support', 'Criticizes taxpayer spending on a White House ballroom and other favored projects', 'Nydia M. Velázquez opposes taxpayer spending on a white House ballroom and other favored projects.', 'Supports scrutiny of taxpayer spending on a White House ballroom and other favored projects', 'Nydia M. Velázquez supports scrutiny of taxpayer spending on a White House ballroom and other favored projects.', 'Nydia M. Velázquez opposes taxpayer spending on a white House ballroom and other favored projects.'),
      ('d89f3c2b36ad1139', 'gilbert_cisneros', 'deportations', 'oppose', 'Says mass deportations have hurt rather than helped the construction workforce', 'Gilbert Ray Cisneros, Jr. disagrees that says mass deportations have hurt rather than helped the construction workforce.', 'Opposes mass deportations that he says have hurt the construction workforce', 'Gilbert Ray Cisneros, Jr. opposes mass deportations that he says have hurt the construction workforce.', 'Gilbert Ray Cisneros, Jr. disagrees that says mass deportations have hurt rather than helped the construction workforce.'),
      ('8788a351036bb813', 'kelly_morrison', 'deportations', 'oppose', 'Says mass deportation policy is worsening the construction labor shortage', 'Kelly Morrison disagrees that says mass deportation policy is worsening the construction labor shortage.', 'Opposes the mass deportation policy that she says is worsening the construction labor shortage', 'Kelly Morrison opposes the mass deportation policy that she says is worsening the construction labor shortage.', 'Kelly Morrison disagrees that says mass deportation policy is worsening the construction labor shortage.'),
      ('d97d9f0a5e0652c6', 'maggie_goodlander', 'housing_support', 'support', 'Condemns rent hikes and junk fees by corporate owners of manufactured home communities', 'Maggie Goodlander opposes rent hikes and junk fees by corporate owners of manufactured home communities.', 'Supports protecting residents from rent hikes and junk fees by corporate owners of manufactured home communities', 'Maggie Goodlander supports protecting residents from rent hikes and junk fees by corporate owners of manufactured home communities.', 'Maggie Goodlander opposes rent hikes and junk fees by corporate owners of manufactured home communities.'),
      ('51d09f3bd1b07e61', 'omar', 'doge', 'oppose', 'Says DOGE cuts to worker-safety agencies are wasteful, expensive, and harmful for workers', 'Ilhan Omar disagrees that says DOGE cuts to worker-safety agencies are wasteful, expensive, and harmful for workers.', 'Opposes DOGE cuts to worker-safety agencies', 'Ilhan Omar opposes DOGE cuts to worker-safety agencies, which she says are wasteful, expensive, and harmful for workers.', 'Ilhan Omar disagrees that says DOGE cuts to worker-safety agencies are wasteful, expensive, and harmful for workers.'),
      ('82f701a6cc61f3f4', 'hank_johnson', 'scotus_ethics', 'support', 'Criticizes the Supreme Court for not applying an enforceable code of conduct to itself', 'Henry C. Johnson, Jr. opposes the Supreme Court for not applying an enforceable code of conduct to itself.', 'Supports an enforceable ethics code for the Supreme Court', 'Henry C. Johnson, Jr. supports requiring the Supreme Court to apply an enforceable code of conduct to itself.', 'Henry C. Johnson, Jr. opposes the Supreme Court for not applying an enforceable code of conduct to itself.'),
      ('cdcb9661ea88ba63', 'scott_fitzgerald', 'permitting_reform', 'support', 'Criticizes NEPA environmental reviews and lawsuits for delaying airport construction', 'Scott Fitzgerald opposes NEPA environmental reviews and lawsuits for delaying airport construction.', 'Supports speeding airport construction by limiting delays from NEPA reviews and lawsuits', 'Scott Fitzgerald supports speeding airport construction by limiting delays from NEPA reviews and lawsuits.', 'Scott Fitzgerald opposes NEPA environmental reviews and lawsuits for delaying airport construction.'),
      ('71a9f75eaa7a56dc', 'raskin', 'iran_hostilities', 'support', 'Condemns the President''s unauthorized war in Iran as illegal and costly', 'Jamie Raskin opposes the President''s unauthorized war in Iran as illegal and costly.', 'Supports ending the President''s unauthorized war in Iran', 'Jamie Raskin supports ending the President''s unauthorized war in Iran, which he calls illegal and costly.', 'Jamie Raskin opposes the President''s unauthorized war in Iran as illegal and costly.'),
      ('da4ef179e762bef3', 'raskin', 'tariffs_authority', 'support', 'Condemns unilateral presidential tariffs as an illegal tariff war', 'Jamie Raskin opposes unilateral presidential tariffs as an illegal tariff war.', 'Supports Congress keeping control over tariffs', 'Jamie Raskin supports Congress keeping control over tariffs and opposes unilateral presidential tariffs.', 'Jamie Raskin opposes unilateral presidential tariffs as an illegal tariff war.'),
      ('35eb873787a937bd', 'hank_johnson', 'iran_hostilities', 'support', 'Condemns Trump''s unauthorized war with Iran for driving up fuel and household costs', 'Henry C. Johnson, Jr. opposes Trump''s unauthorized war with Iran for driving up fuel and household costs.', 'Supports ending Trump''s unauthorized war with Iran', 'Henry C. Johnson, Jr. supports ending Trump''s unauthorized war with Iran, which he says is driving up fuel and household costs.', 'Henry C. Johnson, Jr. opposes Trump''s unauthorized war with Iran for driving up fuel and household costs.'),
      ('808f4a3002e78748', 'jared_moskowitz', 'israel_support', 'support', 'Rejects ICC Arrest Warrants Against Israel', 'Jared Moskowitz supports ICC Arrest Warrants Against Israel.', 'Supports Israel and rejects ICC arrest warrants against Israel', 'Jared Moskowitz supports Israel and rejects ICC arrest warrants against Israel.', 'Jared Moskowitz says the International Criminal Court''s arrest warrants against Israeli officials are invalid.'),
      ('f624c18f4a6cecfb', 'tom_mcclintock', 'sanctuary_cities', 'support', 'Opposes Sanctuary Policies', 'Tom McClintock supports sanctuary Policies.', 'Supports ending sanctuary policies', 'Tom McClintock supports ending sanctuary policies.', 'Tom McClintock opposes sanctuary policies that limit local cooperation with federal immigration enforcement.'),
      ('ba69b846c00cbf36', 'summer_lee', 'sanctuary_cities', 'oppose', 'Defends Local Communities Refusing 287(g) Agreements', 'Summer Lee opposes local Communities Refusing 287(g) Agreements.', 'Opposes forcing local communities to sign 287(g) agreements', 'Summer Lee opposes forcing local communities to sign 287(g) agreements.', 'Summer Lee defends local communities that choose not to sign agreements to help enforce federal immigration laws.'),
      ('91fc2fd2b2bca054', 'jefferson_van_drew', 'sanctuary_cities', 'support', 'Opposes Sanctuary State Policies in New Jersey', 'Jefferson Van Drew supports sanctuary State Policies in New Jersey.', 'Supports ending sanctuary state policies in New Jersey', 'Jefferson Van Drew supports ending sanctuary state policies in New Jersey.', 'Jefferson Van Drew opposes sanctuary state policies, such as those in New Jersey.'),
      ('4ffbce40082e9310', 'raskin', 'redistricting_gerrymandering', 'support', 'Opposes Mid-Decade Partisan Gerrymandering', 'Jamie Raskin supports mid-Decade Partisan Gerrymandering.', 'Supports stopping mid-decade partisan gerrymandering', 'Jamie Raskin supports stopping mid-decade partisan gerrymandering.', 'Jamie Raskin opposes redrawing voting districts between censuses to give one party an advantage.'),
      ('01234cea5f78d452', 'glenn_grothman', 'healthcare_market', 'support', 'Oppose a Government Takeover of Healthcare', 'Glenn Grothman supports a Government Takeover of Healthcare.', 'Supports market-based healthcare and opposes a government takeover', 'Glenn Grothman supports market-based healthcare and opposes a government takeover of healthcare.', 'Glenn Grothman opposes the government taking over the entire healthcare system.')
    ) AS v(card_hash, pid, issue_key, stance, old_title, old_summary, new_title, new_summary, plain_summary)
  LOOP
    SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash = c.card_hash FOR UPDATE;
    CONTINUE WHEN NOT FOUND;

    IF i.title = c.new_title AND i.summary = c.new_summary THEN
      CONTINUE;
    END IF;

    IF i.pipeline_label <> 'pipeline_two' OR i.politician_id <> c.pid
       OR i.issue_key <> c.issue_key OR i.stance <> c.stance
       OR i.decision <> 'review' OR i.review_status <> 'pending'
       OR COALESCE(i.title, '') <> c.old_title
       OR COALESCE(i.summary, '') NOT IN (c.old_summary, c.plain_summary) THEN
      RAISE EXCEPTION 'Review card % changed since review; nothing updated', c.card_hash;
    END IF;

    UPDATE pdx_pipeline_two_intake
       SET title = c.new_title, summary = c.new_summary,
           gates = COALESCE(gates, '{}'::jsonb) || '{"summary":"pass"}'::jsonb,
           updated_at = now()
     WHERE id = i.id;
  END LOOP;
END $$;
