-- January 1, 2027: twelve judgment calls approved by Colt at 7:20 PM MT,
-- and restoration of previously approved quotes that did not appear as cards.
-- Guarded by the reviewed intake content. Changed items remain pending.
-- Safe to rerun. Previous cards are retained in review notes.
INSERT INTO "dd_issue_keys" ("issue_key") VALUES
  ('vaccine_policy'),
  ('drinking_water'),
  ('legal_immigration_limits'),
  ('special_prosecutor')
ON CONFLICT ("issue_key") DO NOTHING;
--> statement-breakpoint
INSERT INTO "issue_nodes" ("key","parent_key","branch_key","depth","sort_order","label","short_label","description","is_branch","is_scorable") VALUES
  ('vaccine_policy', 'healthcare', 'healthcare', 1, 540, '💉 Vaccination & Vaccine Access', 'Support science-based vaccination programs and access to vaccines', '', false, true),
  ('drinking_water', 'climate_energy', 'climate_energy', 1, 540, '🚰 Safe Drinking Water', 'Set and enforce health protections for safe drinking water', '', false, true),
  ('legal_immigration_limits', 'immig_legal', 'immigration_border', 2, 540, '🛂 Limits on Legal Immigration', 'Limit legal immigration and place stricter controls on visas', '', false, true),
  ('special_prosecutor', 'checks_and_balances', 'checks_and_balances', 1, 540, '⚖️ Clinton Special Prosecutor', 'Appoint a special prosecutor to investigate Hillary Clinton', '', false, true)
ON CONFLICT ("key") DO NOTHING;
--> statement-breakpoint
DO $migration$
DECLARE
 c jsonb;
 i pdx_pipeline_two_intake%ROWTYPE;
 s pdx_stated_positions%ROWTYPE;
 o pdx_stated_positions%ROWTYPE;
 dest pdx_stated_positions%ROWTYPE;
 sid integer;
 result text;
 why text;
 previous text;
 display_quote text;
 matches integer;
 hidden boolean;
 marker constant text := '[January 1 approved judgment calls and restoration] ';
BEGIN
 FOR c IN SELECT value FROM jsonb_array_elements($triage$[
 {
  "n": 10,
  "hash": "c02ee79c653b71dc",
  "pid": "blunt_rochester",
  "key": "pandemic_preparedness",
  "lane": "govinfo_hearing",
  "old": "support",
  "quote": "how Secretary Kennedy's vaccine policies are creating a lot of confusion in this country and harming families. And I heard from a pediatrician, a parent, a school nurse, and two former ACIP members who were fired by Secretary Kennedy.",
  "url": "https://www.govinfo.gov/content/pkg/CHRG-119shrg62210/html/CHRG-119shrg62210.htm",
  "action": "publish",
  "target": "vaccine_policy",
  "dir": "support",
  "title": "Wants science-based vaccine policies that protect families",
  "summary": "Lisa Blunt Rochester wants science-based vaccine policies that protect families.",
  "note": "Approved by Colt, January 1, 2027, 7:20 PM MT."
 },
 {
  "n": 11,
  "hash": "50335ed3aec0cfeb",
  "pid": "ashley_moody",
  "key": "medical_freedom",
  "lane": "govinfo_hearing",
  "old": "support",
  "quote": "If we are trying to prevent a government that is trying to control a populace based on nothing, based on no justification and making sure that that never happens again, I just want it to be very clear to everyone in this room or anyone who has taken the time to watch that cares about their country and understands what it means to protect freedom.",
  "url": "https://www.govinfo.gov/content/pkg/CHRG-119shrg64606/html/CHRG-119shrg64606.htm",
  "action": "reject",
  "target": "medical_freedom",
  "dir": "support",
  "title": "Oppose Unjustified Government Control Over the Public",
  "summary": "Oppose Unjustified Government Control Over the Public",
  "note": "Approved by Colt, January 1, 2027, 7:20 PM MT. Rejected as too general for medical freedom."
 },
 {
  "n": 22,
  "hash": "fcc52f986893a96e",
  "pid": "maxine_waters",
  "key": "crypto_cbdc",
  "lane": "govinfo_hearing",
  "old": "oppose",
  "quote": "They have jammed through weak stablecoin and market structure legislation creating rules that put the Trump family and its wealth ahead of America and its security.",
  "url": "https://www.govinfo.gov/content/pkg/CHRG-119hhrg64481/html/CHRG-119hhrg64481.htm",
  "action": "curated",
  "target": "crypto_cbdc",
  "dir": "oppose",
  "title": "Wants strong protections in crypto legislation",
  "summary": "Maxine Waters wants strong protections in crypto legislation.",
  "note": "Approved by Colt, January 1, 2027, 7:20 PM MT."
 },
 {
  "n": 37,
  "hash": "642e4136116467cc",
  "pid": "paul_tonko",
  "key": "gov_regulation",
  "lane": "govinfo_hearing",
  "old": "oppose",
  "quote": "Second, we should establish a clear set of criteria for EPA to use when determining whether or not to set a national drinking water standard. Specifically, does a contaminant pose a public health threat and is it affecting a significant number of people? Our current regulatory system just isn't working. I believe everyone here wants to protect people from unsafe water. But without giving EPA the ability to set timely health- protective standards, we know some Americans will simply not have access to safe drinking water.",
  "url": "https://www.govinfo.gov/content/pkg/CHRG-119hhrg64117/html/CHRG-119hhrg64117.htm",
  "action": "split",
  "target": "drinking_water",
  "dir": "support",
  "title": "Wants EPA to set timely health-protective drinking water standards",
  "summary": "Paul Tonko wants EPA to set timely health-protective drinking water standards.",
  "note": "Approved by Colt, January 1, 2027, 7:20 PM MT.",
  "split": {
   "url": "https://tonko.house.gov/news/documentsingle.aspx?DocumentID=4686",
   "target": "opioid_crisis",
   "curated": true,
   "quote": "Our bipartisan bill ensures state Medicaid programs are putting patient health first by eliminating unnecessary barriers preventing those who need lifesaving addiction medication from accessing it.",
   "summary": "Paul Tonko wants to eliminate unnecessary barriers to addiction treatment medication."
  }
 },
 {
  "n": 38,
  "hash": "36b2289b4629c56f",
  "pid": "pallone",
  "key": "gov_regulation",
  "lane": "govinfo_hearing",
  "old": "oppose",
  "quote": "We saw some progress under the Biden administration with the historic PFAS standards and the improved lead and copper rule. But, regrettably, the chemical industry and water utilities have filed lawsuits challenging these health-protective standards, citing the cost of compliance, and this puts these important protections in jeopardy.",
  "url": "https://www.govinfo.gov/content/pkg/CHRG-119hhrg64117/html/CHRG-119hhrg64117.htm",
  "action": "split",
  "target": "drinking_water",
  "dir": "support",
  "title": "Wants to keep PFAS and lead protections for drinking water",
  "summary": "Frank Pallone wants to keep PFAS and lead protections for drinking water.",
  "note": "Approved by Colt, January 1, 2027, 7:20 PM MT.",
  "split": {
   "url": "https://pallone.house.gov/media/press-releases/pallone-and-wyden-warn-millions-cancer-are-risk-losing-their-health-care-due",
   "target": "medicaid",
   "curated": false,
   "quote": "The truth is cancer patients are going to be drowning in paperwork just to keep their Medicaid coverage when they need it most. It’s cruel and wrong, which is why Democrats are going to fight relentlessly to repeal these paperwork requirements designed to kick people off their health care.",
   "summary": "Frank Pallone wants to repeal Medicaid paperwork requirements that he says kick people off their health care."
  }
 },
 {
  "n": 60,
  "hash": "e75ed7960f1be1d6",
  "pid": "jayapal",
  "key": "border_security",
  "lane": "govinfo_hearing",
  "old": "oppose",
  "quote": "Arrests of immigrants without a single criminal conviction surged by 770 percent. These immigrants of all immigration statuses get locked up, or deported, or disappeared at tremendous cost to you, the taxpayers, and to the traumatized communities that are left behind. That is not a public safety agenda, that is a public safety disaster.",
  "url": "https://www.govinfo.gov/content/pkg/CHRG-119hhrg64139/html/CHRG-119hhrg64139.htm",
  "action": "publish",
  "target": "deportations",
  "dir": "oppose",
  "title": "Wants to stop arresting and deporting immigrants without criminal convictions",
  "summary": "Pramila Jayapal wants to stop arresting and deporting immigrants without criminal convictions.",
  "note": "Approved by Colt, January 1, 2027, 7:20 PM MT."
 },
 {
  "n": 66,
  "hash": "92474e73747972dd",
  "pid": "chip_roy",
  "key": "immigration_reform",
  "lane": "govinfo_hearing",
  "old": "oppose",
  "quote": "This Congress should act immediately to codify what the President has been doing to close the loopholes under asylum and parole, the catch and release policies. To codify those that a future Biden and Mayorkas Administration cannot do to the American people what these radical leftists did to the American people,",
  "url": "https://www.govinfo.gov/content/pkg/CHRG-119hhrg64139/html/CHRG-119hhrg64139.htm",
  "action": "publish",
  "target": "asylum_rules",
  "dir": "support",
  "title": "Wants Congress to close loopholes under asylum and parole",
  "summary": "Chip Roy wants Congress to close loopholes under asylum and parole.",
  "note": "Approved by Colt, January 1, 2027, 7:20 PM MT.",
  "display": "This Congress should act immediately to codify what the President has been doing to close the loopholes under asylum and parole, the catch and release policies."
 },
 {
  "n": 148,
  "hash": "aa8f54b92334227d",
  "pid": "trump",
  "key": "daca_dreamers",
  "lane": "promise_lead",
  "old": "oppose",
  "quote": "Immediately terminate President Obama’s two illegal executive amnesties.",
  "url": "https://web.archive.org/web/20160929155137id_/https://www.donaldjtrump.com/policies/immigration/",
  "action": "curated",
  "target": "daca_dreamers",
  "dir": "oppose",
  "title": "Recorded change on DACA and Dreamers",
  "summary": "Donald Trump recorded change on DACA and Dreamers.",
  "note": "Approved by Colt, January 1, 2027, 7:20 PM MT."
 },
 {
  "n": 150,
  "hash": "e102452a1fcb30e8",
  "pid": "trump",
  "key": "immig_legal",
  "lane": "promise_lead",
  "old": "oppose",
  "quote": "Keep immigration levels, measured by population share, within historical norms.",
  "url": "https://web.archive.org/web/20160929155137id_/https://www.donaldjtrump.com/policies/immigration/",
  "action": "publish",
  "target": "legal_immigration_limits",
  "dir": "support",
  "title": "Wants to keep immigration levels within historical norms",
  "summary": "Donald Trump wants to keep immigration levels within historical norms.",
  "note": "Approved by Colt, January 1, 2027, 7:20 PM MT."
 },
 {
  "n": 149,
  "hash": "b175420743cabf97",
  "pid": "trump",
  "key": "immig_legal",
  "lane": "promise_lead",
  "old": "oppose",
  "quote": "Establish new immigration controls to boost wages and to ensure that open jobs are offered to American workers first.",
  "url": "https://web.archive.org/web/20160929155137id_/https://www.donaldjtrump.com/policies/immigration/",
  "action": "publish",
  "target": "legal_immigration_limits",
  "dir": "support",
  "title": "Wants new immigration controls and open jobs offered to American workers first",
  "summary": "Donald Trump wants new immigration controls and open jobs offered to American workers first.",
  "note": "Approved by Colt, January 1, 2027, 7:20 PM MT."
 },
 {
  "n": 151,
  "hash": "a3e0a5ff2f226bf5",
  "pid": "trump",
  "key": "immig_legal",
  "lane": "promise_lead",
  "old": "oppose",
  "quote": "The J-1 visa jobs program for foreign youth will be terminated and replaced with a resume bank for inner city youth provided to all corporate subscribers to the J-1 visa program.",
  "url": "https://web.archive.org/web/20151231145521id_/https://www.donaldjtrump.com/positions/immigration-reform",
  "action": "publish",
  "target": "legal_immigration_limits",
  "dir": "support",
  "title": "Wants to end the J-1 visa jobs program and replace it with a resume bank",
  "summary": "Donald Trump wants to end the J-1 visa jobs program and replace it with a resume bank.",
  "note": "Approved by Colt, January 1, 2027, 7:20 PM MT."
 },
 {
  "n": 152,
  "hash": "be069a179627cf9b",
  "pid": "trump",
  "key": "immig_legal",
  "lane": "promise_lead",
  "old": "oppose",
  "quote": "increase fees on all temporary visas issued to Mexican CEOs and diplomats (and if necessary cancel them); increase fees on all border crossing cards – of which we issue about 1 million to Mexican nationals each year (a major source of visa overstays); increase fees on all NAFTA worker visas from Mexico (another major source of overstays); and increase fees at ports of entry to the United States from Mexico",
  "url": "https://web.archive.org/web/20151231145521id_/https://www.donaldjtrump.com/positions/immigration-reform",
  "action": "publish",
  "target": "legal_immigration_limits",
  "dir": "support",
  "title": "Wants higher fees on temporary visas and border crossings from Mexico",
  "summary": "Donald Trump wants higher fees on temporary visas and border crossings from Mexico.",
  "note": "Approved by Colt, January 1, 2027, 7:20 PM MT."
 },
 {
  "n": 153,
  "hash": "e321ac97b5444e59",
  "pid": "trump",
  "key": "free_speech",
  "lane": "promise_lead",
  "old": "oppose",
  "quote": "Our current libel laws are a sham and a disgrace, and do not represent American values or American fairness.",
  "url": "https://www.presidency.ucsb.edu/documents/remarks-during-cabinet-meeting-0",
  "action": "curated",
  "target": "free_speech",
  "dir": "oppose",
  "title": "Wants changes to libel laws",
  "summary": "Donald Trump wants changes to libel laws.",
  "note": "Approved by Colt, January 1, 2027, 7:20 PM MT."
 },
 {
  "n": 154,
  "hash": "c8c9197fe35ad6f3",
  "pid": "trump",
  "key": "special_prosecutor",
  "lane": "promise_lead",
  "old": "oppose",
  "quote": "I don't want to hurt them. I don't want to hurt them. They're, they're good people. I don't want to hurt them.",
  "url": "https://www.presidency.ucsb.edu/documents/interview-with-lesley-stahl-cbs-news-60-minutes",
  "action": "curated",
  "target": "special_prosecutor",
  "dir": "oppose",
  "title": "Recorded change on a special prosecutor for Hillary Clinton",
  "summary": "Donald Trump recorded change on a special prosecutor for Hillary Clinton.",
  "note": "Approved by Colt, January 1, 2027, 7:20 PM MT."
 },
 {
  "n": 155,
  "hash": "26316dbbae529c81",
  "pid": "trump",
  "key": "tiktok_ban",
  "lane": "promise_lead",
  "old": "oppose",
  "quote": "FOR ALL OF THOSE THAT WANT TO SAVE TIK TOK IN AMERICA, VOTE TRUMP!",
  "url": "https://truthsocial.com/@realDonaldTrump/113081258242253706",
  "action": "curated",
  "target": "tiktok_ban",
  "dir": "oppose",
  "title": "Recorded change on TikTok",
  "summary": "Donald Trump recorded change on TikTok.",
  "note": "Approved by Colt, January 1, 2027, 7:20 PM MT."
 },
 {
  "n": 76,
  "hash": "3648fb9d62ccb0db",
  "pid": "steve_cohen",
  "key": "pardon_power",
  "lane": "govinfo_hearing",
  "old": "support",
  "quote": "We need to reform the pardon power and give less power to the President to give pardons.",
  "url": "https://www.govinfo.gov/content/pkg/CHRG-119hhrg63601/html/CHRG-119hhrg63601.htm",
  "action": "recover",
  "target": "pardon_power",
  "dir": "support",
  "title": "Wants to limit the president's pardon power",
  "summary": "Steve Cohen wants to limit the president's pardon power.",
  "note": "Restore an approved quote whose card was missing from the preview."
 },
 {
  "n": 115,
  "hash": "f65e6319087989fb",
  "pid": "scott_fitzgerald",
  "key": "cut_spending",
  "lane": "govinfo_hearing",
  "old": "support",
  "quote": "The inflation that we're feeling now is the result of government intervention and probably some reckless spending. Coronavirus didn't cause our supply chain issues. Shutting down the economy did",
  "url": "https://www.govinfo.gov/content/pkg/CHRG-117hhrg48832/html/CHRG-117hhrg48832.htm",
  "action": "recover",
  "target": "cut_spending",
  "dir": "support",
  "title": "Wants to stop reckless government spending that he says contributes to inflation",
  "summary": "Scott Fitzgerald wants to stop reckless government spending that he says contributes to inflation.",
  "note": "Restore an approved quote whose card was missing from the preview."
 },
 {
  "n": 4,
  "hash": "6d8d91d2d746bb6c",
  "pid": "derek_tran",
  "key": "immig_legal",
  "lane": "govinfo_hearing",
  "old": "support",
  "quote": "the U.S. Citizenship and Immigration Services announced it will make temporary visa holders leave America to apply for green cards, something that I am actually working with the Judiciary Committee to oppose.",
  "url": "https://www.govinfo.gov/content/pkg/CHRG-119hhrg64146/html/CHRG-119hhrg64146.htm",
  "action": "recover",
  "target": "immig_legal",
  "dir": "support",
  "title": "Wants to stop forcing temporary visa holders to leave the U.S. to apply for green cards",
  "summary": "Derek Tran wants to stop forcing temporary visa holders to leave the U.S. to apply for green cards.",
  "note": "Restore an approved quote whose card was missing from the preview."
 },
 {
  "n": 16,
  "hash": "94278a07d13932c9",
  "pid": "scott_turner",
  "key": "immigrant_benefits",
  "lane": "govinfo_hearing",
  "old": "oppose",
  "quote": "So we have been working with the Department of Homeland Security and other Federal agency partners to make sure that those that are living inside of HUD-funded properties are indeed American citizens, that they are upholding the living conditions that they",
  "url": "https://www.govinfo.gov/content/pkg/CHRG-119hhrg63860/html/CHRG-119hhrg63860.htm",
  "action": "recover",
  "target": "immigrant_benefits",
  "dir": "support",
  "title": "Wants to restrict HUD-funded housing to American citizens",
  "summary": "Scott Turner wants to restrict HUD-funded housing to American citizens.",
  "note": "Restore an approved quote whose card was missing from the preview.",
  "display": "So we have been working with the Department of Homeland Security and other Federal agency partners to make sure that those that are living inside of HUD-funded properties are indeed American citizens, that they are upholding the living conditions that they are supposed to be upholding for our people that live inside of those."
 },
 {
  "n": 26,
  "hash": "6212d0e962a549d3",
  "pid": "maggie_hassan",
  "key": "gov_regulation",
  "lane": "govinfo_hearing",
  "old": "oppose",
  "quote": "I am concerned that in the wake of Loper Bright, we may see a retreat from evidence-based policymaking, just at a time when I think we really need to be evidence-based. I am concerned we will see it particularly in areas where Congress has historically relied on agency experts to apply the best available science and data. We know that some degree of agency flexibility is also essential for implementing laws effectively in complex and evolving areas.",
  "url": "https://www.govinfo.gov/content/pkg/CHRG-119shrg61441/html/CHRG-119shrg61441.htm",
  "action": "recover",
  "target": "gov_regulation",
  "dir": "oppose",
  "title": "Wants agencies to keep making evidence-based decisions with regulatory flexibility",
  "summary": "Maggie Hassan wants agencies to keep making evidence-based decisions with regulatory flexibility.",
  "note": "Restore an approved quote whose card was missing from the preview."
 },
 {
  "n": 146,
  "hash": "908b60d5467049a9",
  "pid": "brad_knott",
  "key": "deportations",
  "lane": "govinfo_hearing",
  "old": "support",
  "quote": "All of this comes as the President has enacted mass deportations. He has fought the resistance of sanctuary cities, and the results are as plain as day: When you enforce immigration laws, communities get safer.",
  "url": "https://www.govinfo.gov/content/pkg/CHRG-119hhrg64476/html/CHRG-119hhrg64476.htm",
  "action": "recover",
  "target": "deportations",
  "dir": "support",
  "title": "Wants to continue mass deportations and immigration enforcement",
  "summary": "Brad Knott wants to continue mass deportations and immigration enforcement.",
  "note": "Restore an approved quote whose card was missing from the preview."
 },
 {
  "n": 21,
  "hash": "c1cb9930421847ea",
  "pid": "owens",
  "key": "edu_parental",
  "lane": "govinfo_hearing",
  "old": "support",
  "quote": "We are seeing adults, grown people that have the power of having little children in their class that they cannot escape. They are captured, hiding from the parents the curriculum that they are going to teach no matter what the parents think or do not think.",
  "url": "https://www.govinfo.gov/content/pkg/CHRG-119hhrg65590/html/CHRG-119hhrg65590.htm",
  "action": "recover",
  "target": "edu_parental",
  "dir": "support",
  "title": "Wants schools to stop hiding classroom curriculum from parents",
  "summary": "Burgess Owens wants schools to stop hiding classroom curriculum from parents.",
  "note": "Restore an approved quote whose card was missing from the preview."
 }
]$triage$::jsonb)
 LOOP
  i:=NULL; s:=NULL; o:=NULL; dest:=NULL; sid:=NULL; result:=NULL; why:=NULL; previous:=''; hidden:=false;
  SELECT * INTO i FROM pdx_pipeline_two_intake WHERE card_hash=c->>'hash' FOR UPDATE;
  IF NOT FOUND THEN
   SELECT count(*) INTO matches FROM pdx_pipeline_two_intake
    WHERE pipeline_label='pipeline_two' AND politician_id=c->>'pid' AND issue_key=c->>'key'
      AND quote=c->>'quote' AND source_url=c->>'url';
   IF matches=1 THEN
    SELECT * INTO i FROM pdx_pipeline_two_intake
     WHERE pipeline_label='pipeline_two' AND politician_id=c->>'pid' AND issue_key=c->>'key'
       AND quote=c->>'quote' AND source_url=c->>'url' FOR UPDATE;
   ELSE
    RAISE WARNING 'Approved review card % (%|%) unchanged: no unique matching intake row',c->>'hash',c->>'pid',c->>'key';
    CONTINUE;
   END IF;
  END IF;
  CONTINUE WHEN strpos(COALESCE(i.review_note,''),marker)=1;
  display_quote:=COALESCE(c->>'display',i.quote);

  IF i.pipeline_label IS DISTINCT FROM 'pipeline_two' OR i.politician_id IS DISTINCT FROM c->>'pid'
     OR i.issue_key IS DISTINCT FROM c->>'key' OR i.source_lane IS DISTINCT FROM c->>'lane'
     OR i.quote IS DISTINCT FROM c->>'quote' OR i.source_url IS DISTINCT FROM c->>'url' THEN
   why:='intake content changed';
  ELSIF c->>'action'='recover' THEN
   IF NOT (
      (i.decision IN ('review','duplicate') AND i.review_status='pending' AND COALESCE(i.reviewed_by,'')='')
      OR (i.decision IN ('attached','published') AND i.review_status IN ('approved','pending'))
    ) OR i.stance NOT IN (c->>'old',c->>'dir')
      OR (i.reviewed_by IS NOT NULL AND i.reviewed_by<>'owner review triage' AND i.review_status<>'approved') THEN
    why:='intake state changed';
   END IF;
  ELSIF NOT (i.decision='review' AND i.review_status='pending') OR i.stance IS DISTINCT FROM c->>'old' THEN
   why:='intake state changed';
  END IF;

  IF why IS NULL AND c->>'action'='reject' THEN
   UPDATE pdx_pipeline_two_intake SET decision='rejected',review_status='rejected',
    review_note=marker||(c->>'note'),reviewed_by='owner review triage',reviewed_at=now(),updated_at=now()
    WHERE id=i.id;
   CONTINUE;
  END IF;

  IF why IS NULL AND c->>'action'<>'curated' AND COALESCE(i.ground_truth,'') NOT IN ('',c->>'dir') THEN
   why:='ground truth disagrees';
  END IF;

  IF why IS NULL AND c->>'action'='curated' THEN
   result:='attached';
  ELSIF why IS NULL THEN
   SELECT * INTO s FROM pdx_stated_positions
    WHERE politician_id=i.politician_id AND issue_key=c->>'target' FOR UPDATE;

   IF s.id IS NOT NULL AND s.provenance='pipeline' AND s.pipeline_label IS NULL THEN
    hidden:=s.evidence IS NULL OR s.evidence='[]'::jsonb OR s.evidence='null'::jsonb
      OR s.source_url ~* '/(in[-_]?the[-_]?news|inthenews)(/|[?]|$)'
      OR s.source_url ~* '^https?://(www[.])?c-?span[.]org/';
   END IF;

   IF c->>'action'='split' THEN
    SELECT * INTO o FROM pdx_stated_positions
     WHERE politician_id=i.politician_id AND issue_key='gov_regulation' FOR UPDATE;
    IF o.id IS NOT NULL AND NOT (o.status='active' AND o.provenance='pipeline'
       AND o.source_url=c->'split'->>'url' AND o.pipeline_label IS NULL) THEN
     why:='existing red-tape card changed';
    ELSIF o.id IS NOT NULL AND NOT (c->'split'->>'curated')::boolean THEN
     SELECT * INTO dest FROM pdx_stated_positions
      WHERE politician_id=i.politician_id AND issue_key=c->'split'->>'target' FOR UPDATE;
     IF dest.id IS NOT NULL AND NOT (dest.status='withdrawn' AND dest.provenance='pipeline' AND dest.pipeline_label IS NULL) THEN
      why:='destination for previous red-tape card already exists';
     END IF;
    END IF;
   END IF;

   IF why IS NULL THEN
    IF s.id IS NULL THEN result:='insert';
    ELSIF s.provenance<>'pipeline' THEN why:='existing card is not a pipeline card';
    ELSIF s.status='active' AND s.pipeline_label='pipeline_two' AND COALESCE(s.quote,'')<>'' THEN
      IF s.stance=c->>'dir' THEN result:='attached';
      ELSE why:='existing card disagrees'; END IF;
    ELSIF c->>'action'='recover' AND s.status='active' AND hidden THEN
      -- The legacy row is not served. Use the approved primary-source quote.
      result:='replace';
    ELSIF s.status='active' AND s.stance=c->>'dir' THEN result:='attached';
    ELSIF s.status='withdrawn' AND (c->>'action'='recover' OR s.pipeline_label IS NULL) THEN
      result:='replace';
    ELSE why:='existing card disagrees or is withdrawn';
    END IF;
   END IF;
  END IF;

  IF why IS NOT NULL THEN
   RAISE WARNING 'Approved review card % (%|%) unchanged: %',i.card_hash,i.politician_id,i.issue_key,why;
   CONTINUE;
  END IF;

  IF c->>'action'='split' AND o.id IS NOT NULL THEN
   previous:=previous||' Previous red-tape card: '||row_to_json(o)::text;
   IF NOT (c->'split'->>'curated')::boolean THEN
    IF dest.id IS NULL THEN
     INSERT INTO pdx_stated_positions
      (politician_id,issue_key,stance,text,source_url,source_label,confidence,strength,
       strong_count,weak_count,rules_version,status,provenance,evidence,
       pipeline_label,source_lane,quote,summary)
     VALUES(i.politician_id,c->'split'->>'target','support',c->'split'->>'summary',o.source_url,o.source_label,
       COALESCE(o.confidence,.95),'strong',1,0,'pipeline-two-v1','active','pipeline','[]'::jsonb,
       'pipeline_two','speech',c->'split'->>'quote',c->'split'->>'summary');
    ELSE
     previous:=previous||' Previous destination card: '||row_to_json(dest)::text;
     UPDATE pdx_stated_positions SET stance='support',text=c->'split'->>'summary',summary=c->'split'->>'summary',
       source_url=o.source_url,source_label=o.source_label,confidence=COALESCE(o.confidence,.95),
       strength='strong',strong_count=1,weak_count=0,rules_version='pipeline-two-v1',status='active',
       evidence='[]'::jsonb,consistency=NULL,text_kind=NULL,pipeline_label='pipeline_two',source_lane='speech',
       quote=c->'split'->>'quote',promoted_at=now(),updated_at=now()
      WHERE id=dest.id;
    END IF;
   END IF;
   -- Keep a protected tombstone so Locker recomputation does not recreate the misfiled card.
   UPDATE pdx_stated_positions SET status='withdrawn',pipeline_label='pipeline_two',updated_at=now() WHERE id=o.id;
  END IF;

  IF result='insert' THEN
   INSERT INTO pdx_stated_positions
    (politician_id,issue_key,stance,text,source_url,source_label,confidence,strength,
     strong_count,weak_count,rules_version,status,provenance,evidence,
     pipeline_label,source_lane,quote,summary)
   VALUES(i.politician_id,c->>'target',c->>'dir',c->>'summary',i.source_url,COALESCE(i.source_label,'Source'),
     COALESCE(i.confidence,.95),'strong',1,0,'pipeline-two-v1','active','pipeline','[]'::jsonb,
     'pipeline_two',i.source_lane,display_quote,c->>'summary')
   RETURNING id INTO sid;
   result:='published';
  ELSIF result='replace' THEN
   previous:=previous||' Previous card: '||row_to_json(s)::text;
   UPDATE pdx_stated_positions SET stance=c->>'dir',text=c->>'summary',summary=c->>'summary',
     source_url=i.source_url,source_label=COALESCE(i.source_label,'Source'),confidence=COALESCE(i.confidence,.95),
     strength='strong',strong_count=1,weak_count=0,rules_version='pipeline-two-v1',status='active',
     provenance='pipeline',evidence='[]'::jsonb,consistency=NULL,text_kind=NULL,
     pipeline_label='pipeline_two',source_lane=i.source_lane,quote=display_quote,promoted_at=now(),updated_at=now()
    WHERE id=s.id RETURNING id INTO sid;
   result:='published';
  ELSIF result='attached' AND c->>'action'<>'curated' THEN
   sid:=s.id;
  END IF;

  UPDATE pdx_pipeline_two_intake SET issue_key=c->>'target',stance=c->>'dir',title=c->>'title',summary=c->>'summary',
    decision=result,review_status='approved',
    reasons='[]'::jsonb,
    stated_position_id=sid,
    review_note=marker||(c->>'note')||' Original topic: '||(c->>'key')||'.'
      ||CASE WHEN COALESCE(i.review_note,'')<>'' THEN ' Previous review note: '||i.review_note ELSE '' END||previous,
    reviewed_by='owner review triage',reviewed_at=now(),updated_at=now()
   WHERE id=i.id;
 END LOOP;
END $migration$;
