// ─────────────────────────────────────────────────────────────────────────────
// stance-topic-vocab.mjs — scoring vocabulary for every PolitiDex issue key
// ─────────────────────────────────────────────────────────────────────────────
// The scorer (stance-score-core.mjs) keeps its hand-calibrated rules for
// cost_living (the Talarico ground truth) and healthcare_costs. Every OTHER key
// in the issue register (ISSUE_MAP in alignment-tool.js → db/issue-keys.json,
// the same 220 keys the related-issues map relates) gets its rules from the
// compact spec below. The rule engine is unchanged: R1–R6 and WEIGHTS apply to
// every topic alike; a topic only supplies what counts as a mention, an
// explicit statement and an implication.
//
// POLARITY. "support" always means support for the issue's own position — the
// register's chip line, quoted in `pos` — and "oppose" means against it. So
// "secure the border" is support on border_security, and "ban assault weapons"
// is support on gun_safety but oppose on gun_rights.
//
// SPEC FIELDS (all regex source strings, matched case-insensitively):
//   label     reader-facing issue name (register label without the emoji)
//   pos       the position "support" means (register chip line)
//   terms     what counts as a MENTION of the topic
//   up        objects of a pro verb (protect / expand / fund …) → explicit support
//   down      objects of a down verb (cut / end / ban / stop …) → explicit support
//   upCon     objects of a pro verb → explicit oppose
//   downCon   objects of a down verb → explicit oppose
//   pro, con  whole extra fragments → explicit support / oppose
//   problems  R6(a): a remedy verb aimed at one of these → implied support
//   protects  R6(a): a repeal verb aimed at one of these → implied oppose
//   outcome   R6(b): an outcome the speaker wants changed (support when repeated)
//   linkedCon / linkedObj  LINKED OPPOSE (oppose-gt-rules, opt-in): an oppose
//             fragment aimed at "this legislation" / "these tax increases"
//             (linkedCon) reads as an explicit oppose only when a sentence
//             within LINKED_WINDOW of it names the specific thing opposed
//             (linkedObj). Keys without both fields read exactly as before.
//
// A verb and its object must sit in one clause: the gap between them may not
// cross "and / but / while / or …", so "cut taxes and protect Social Security"
// never reads as cutting Social Security.

const PRO = String.raw`(?:protect\w{0,3}|defend\w{0,3}|preserv\w{0,3}|strengthen\w{0,3}|support\w{0,3}|champion\w{0,3}|fight(?:s|ing)? (?:for|to (?:protect|expand|keep|secure|fund|pass|save))|fought (?:for|to)|stand(?:s|ing)? up for|stood up for|expand\w{0,3}|invest\w{0,3} in|fully fund\w{0,3}|fund(?:s|ed|ing)?|increas\w{0,3}|boost\w{0,3}|secur(?:e|es|ed|ing)|restor\w{0,3}|sav(?:e|es|ed|ing)|keep(?:s|ing)?|guarantee\w{0,2}|improv\w{0,3}|deliver\w{0,3}|build(?:s|ing)?|built|pass(?:es|ed|ing)?|back(?:s|ed|ing)?|uphold\w{0,3}|safeguard\w{0,3}|creat(?:e|es|ed|ing)|mak(?:e|es|ing)|bring(?:s|ing)?|requir(?:e|es|ed|ing)|help\w{0,3}|honor\w{0,3}|enforc\w{0,3}|moderniz\w{0,3}|speed(?:s|ing)? up|sped up|legaliz\w{0,3}|decriminaliz\w{0,3}|rais(?:e|es|ed|ing)|unleash\w{0,3}|hold\w{0,3}|put(?:s|ting)?|giv(?:e|es|ing)|lock(?:s|ed|ing)? down|finish\w{0,3}|deport\w{0,3}|audit\w{0,3}|welcom\w{0,3}|conserv\w{0,3}|cod\w{0,3}|act(?:s|ed|ing)? on)`;

const DOWN = String.raw`(?:cut(?:s|ting)?|lower(?:s|ed|ing)?|reduc(?:e|es|ed|ing)|slash(?:es|ed|ing)?|end(?:s|ed|ing)?|stop(?:s|ped|ping)?|ban(?:s|ned|ning)?|eliminat\w{0,3}|abolish\w{0,3}|repeal\w{0,3}|block\w{0,3}|oppos(?:e|es|ed|ing)|reject\w{0,3}|fight(?:s|ing)? against|crack(?:s|ing)? down on|rein(?:s|ing)? in|cap(?:s|ped|ping)?|limit\w{0,3}|roll(?:s|ed|ing)? back|scrap(?:s|ped|ping)?|defund\w{0,3}|gut(?:s|ted|ting)?|shrink\w{0,3}|tackl\w{0,3}|combat\w{0,3}|prevent\w{0,3}|stand(?:s|ing)? against|vot(?:e|ed|ing) against|freez\w{0,3}|halt\w{0,3}|restrict\w{0,3}|rescind\w{0,3}|dismantl\w{0,3}|curb\w{0,3}|fix(?:es|ed|ing)?|bring(?:s|ing)? down)`;

// R6(a) remedy verbs (problem + remedy) and repeal verbs (removing a protection).
const REMEDY = String.raw`(?:lower(?:s|ed|ing)?|cut(?:s|ting)?|reduc(?:e|es|ed|ing)|slash(?:es|ed|ing)?|stop(?:s|ped|ping)?|end(?:s|ed|ing)?|ban(?:s|ned|ning)?|crack(?:s|ing)? down on|rein(?:s|ing)? in|tackl\w{0,3}|fix(?:es|ed|ing)?|combat\w{0,3}|fight(?:s|ing)?|fought|confront\w{0,3}|address\w{0,3}|solv\w{0,3}|prevent\w{0,3}|root(?:s|ed|ing)? out|clean(?:s|ed|ing)? up|go after|hold \w+ accountable for|curb\w{0,3}|bring(?:s|ing)? down|drive down|shut(?:s|ting)? down|dismantl\w{0,3}|eliminat\w{0,3}|halt\w{0,3}|freez\w{0,3}|cap(?:s|ped|ping)?)`;
const REPEAL = String.raw`(?:repeal\w{0,3}|scrap(?:s|ped|ping)?|kill(?:s|ed|ing)?|block\w{0,3}|eliminat\w{0,3}|gut(?:s|ted|ting)?|defund\w{0,3}|dismantl\w{0,3}|abolish\w{0,3}|rescind\w{0,3}|overturn\w{0,3}|strip(?:s|ped|ping)? away|tear(?:s|ing)? down|undermin\w{0,3})`;

// The verb→object gap stays inside one clause.
const GAP = String.raw`(?:(?!\b(?:and|but|while|or|so|because|yet|then|instead)\b)[^.!?;:]){0,60}?`;

const COST_OUTCOME = String.raw`(?:too (?:high|expensive|much)|so expensive|sky-?high|skyrocket\w*|soar(?:ing|ed)|through the roof|out of reach|unaffordable|can(?:no|'|’)?t afford|cannot afford|struggl\w* to (?:pay|afford)|priced out|crushing)`;

// ── POLARITY FRAMES (polarity-v1: deportations, birthright citizenship,
// pro_life / pro_choice, gun_safety / gun_rights) ──────────────────────────────
// For these keys the side a sentence takes depends on WHAT the verb is aimed at,
// not on which topic words appear: "condemn the mass deportation agenda" is
// against mass deportation, "defeat the attempt to dismantle birthright
// citizenship" defends it, "voted to pass the Born-Alive Act" is pro-life and
// "requiring gun owners to store their firearms" is a gun-safety measure. Two
// optional spec fields carry this (compileTopicRules → TOPIC_RULES):
//   frameSupport / frameOppose  whole fragments that state the side outright.
//       Read before the generic up / down rules and never flipped by a
//       counter-frame (the fragment already says which way it points). The
//       own-voice, quote, negation and question checks still apply.
//   vetoSupport / vetoOppose    a sentence that only describes the topic —
//       criticism of the policy, someone else's action, an event — never
//       reads that side from the generic rules (zero weight).
// Inside a frame the verb→object gap may not cross a clause break, a contrast
// ("from / against / not / without / by …") or someone else's attack on the
// object ("attacks on ICE").
const FGAP = String.raw`(?:(?!\b(?:and|but|while|or|so|because|yet|then|instead|from|against|not|never|no|without|by|through|via|unlike|rather|attacks?|smears?|war on|remov\w*|repeal\w*|elimination|rollback|defeat\w*|failure|overturn\w*|anti-[\w-]+|stop\w*|block\w*|kill\w*|oppos\w*|reject\w*|halt\w*|prevent\w*|prohibit\w*|that|which|who|say|says|said)\b)[^.!?;:]){0,80}?`;
// Verbs that put the speaker against what follows.
const AGAINST_V = String.raw`(?:condemn\w{0,3}|repeal\w{0,3}|rescind\w{0,3}|overturn\w{0,3}|scrap(?:s|ped|ping)?|roll(?:s|ed|ing)? back|litigat\w{0,3} against|fight(?:s|ing)?(?= (?:any|all|every|these|those|this|the) )|fought(?= (?:any|all|every|these|those|this|the) )|denounc\w{0,3}|decr(?:y|ies|ied|ying)|oppos(?:e|es|ed|ing)|reject\w{0,3}|fight(?:s|ing)? (?:back )?against|fought (?:back )?against|stand(?:s|ing)? (?:up )?against|stood (?:up )?against|speak(?:s|ing)? out against|spoke out against|vot(?:e|es|ed|ing) against|block\w{0,3}|stop(?:s|ped|ping)?|halt\w{0,3}|cancel\w{0,3}|resist\w{0,3}|defeat\w{0,3}|challeng\w{0,3}|su(?:e|es|ed|ing)|criticiz\w{0,3}|slam(?:s|med|ming)?|blast\w{0,3}|push(?:es|ed|ing)? back (?:on|against)|(?:have|has|had|raise\w?|express\w{0,2}) (?:serious |grave |deep )?concerns? (?:with|about|over)|concerned (?:with|about|that|by)|alarmed by|outraged by|disturbed by)`;
// Verbs that put the speaker behind what follows.
const BEHIND_V = String.raw`(?:support\w{0,3}|back(?:s|ed|ing)?|champion\w{0,3}|applaud\w{0,3}|commend\w{0,3}|prais\w{0,3}|endors\w{0,3}|cosponsor\w{0,3}|co-sponsor\w{0,3}|sponsor\w{0,3}|introduc\w{0,3}|reintroduc\w{0,3}|vot(?:e|es|ed|ing) (?:for|yes on|in favor of|to pass)|pass(?:es|ed|ing)?|led|lead(?:s|ing)?|fight(?:s|ing)? for|fought for|push(?:es|ed|ing)? for|call(?:s|ed|ing)? for|urg(?:e|es|ed|ing))`;
// An effort or measure someone else is pursuing.
const EFFORT_N = String.raw`(?:attempts?|efforts?|executive orders?|orders?|plans?|push(?:es)?|schemes?|bids?|moves?|bills?|legislation|laws?|measures?|polic(?:y|ies)|proposals?|agenda|crusade|campaign|lawsuits?|suits?|cases?|rulings?)`;
// "efforts BY the Trump Administration to undermine …": who is making the effort.
const BY_ACTOR = String.raw`(?: by (?:the )?(?:[\w'’.-]+ ){1,4}?(?=to\b|that\b))?`;
// "legislation THAT ATTEMPTS to limit …": a relative clause naming what the measure does.
const REL_CLAUSE = String.raw`(?: (?:that|which|who) (?:[\w'’-]+ ){0,3}?)?`;
const RESTRICT_V = String.raw`(?:restrict\w{0,3}|limit\w{0,3}|ban(?:s|ned|ning)?|criminaliz\w{0,3}|outlaw\w{0,3}|undermin\w{0,3}|attack\w{0,3}|strip\w{0,4}|eliminat\w{0,3}|end(?:s|ed|ing)?|dismantl\w{0,3}|abolish\w{0,3}|overturn\w{0,3}|rewrit\w{0,3}|reinterpret\w{0,3}|revok\w{0,3}|den(?:y|ies|ied|ying)|repeal\w{0,3}|take away|roll(?:s|ed|ing)? back|curtail\w{0,3}|erod\w{0,3}|gut(?:s|ted|ting)?|resurrect\w{0,3}|reinstat\w{0,3}|reviv\w{0,3})`;
const EXPAND_V = String.raw`(?:expand\w{0,3}|legaliz\w{0,3}|allow\w{0,3}|permit\w{0,3}|increas\w{0,3}|promot\w{0,3}|codif\w{0,3}|protect\w{0,3}|fund\w{0,3}|guarantee\w{0,2}|enshrin\w{0,3}|push\w{0,2})`;

// Deportations: what the policy is called, and how critics describe it.
const DEPORT_POLICY = String.raw`(?:(?:the )?(?:largest |mass[- ])deportations?(?: operations?| efforts?| programs?| agenda| campaign| machine| flights?)?|deportation (?:agenda|machine|campaign|flights?|quotas?|pipeline|operations?|raids?|efforts?|programs?)|ICE raids|(?:the )?ICE(?: agents?| officers?| enforcement)?\b)`;
const DEPORT_CRITIC = String.raw`\b(?:cruel\w*|inhumane|terroriz\w*|chaos|chaotic|disaster\w*|dehumaniz\w*|un-?american|lawless\w*|jeopardiz\w*|destabiliz\w*|abuses?|arbitrary|quotas?|tear(?:s|ing)? (?:\w+ )?(?:apart )?families|families (?:torn|ripped) apart|in fear|sow\w* (?:\w+ )?fear|weaponiz\w*|turbocharg\w*|internment|rooted in|crusade|not (?:a |the )?(?:practical|real|serious|right|answer)|does not transcend|spending billions on|summary deportations?|due process|loopholes?|unconscionable|persecution)\b`;

// Birthright citizenship.
const BIRTHRIGHT = String.raw`(?:birthright citizenship|(?:the )?(?:fourteenth|14th) amendment['’]?s? citizenship (?:clause|guarantee)|(?:the )?citizenship clause)`;

// Abortion: objects that are not abortion itself (the provider, the industry,
// the drug, a survivor, a data search) and the pro-life bills by name.
const ABORTION_NOT_ACT = String.raw`(?!s? (?:providers?|industry|clinics?|drugs?|pills?|survivors?|attempts?|services act|survivors protection act)\b)`;
const ABORTION_DRUG = String.raw`(?:(?:the )?(?:chemical abortion|abortion (?:pills?|drugs?))(?: drug)?(?: mifepristone)?|mifepristone)`;
const PRO_LIFE_BILLS = String.raw`(?:(?:the )?Born[- ]Alive\b[\w\s'’-]{0,60}?Act|(?:the )?Born[- ]Alive\b|(?:the )?Hyde Amendment|(?:the )?No Taxpayer Funding for Abortion\b[\w\s'’-]{0,30}?Act|(?:the )?Women['’]s Public Health and Safety Act|(?:the )?Pain[- ]Capable Unborn Child Protection Act|(?:the )?Heartbeat Protection Act)`;
const ABORTION_RIGHT = String.raw`(?:abortion|abortions|reproductive (?:rights|freedom|health ?care|care)|(?:the |a |her |a person['’]s |a woman['’]s )?right to (?:choose|(?:have |get |obtain )?(?:an? )?abortion)|roe(?: v\.? wade)?|contracepti\w+|birth control|IVF|mifepristone|medication abortion|abortion (?:pills?|drugs?))`;

// Guns: restrictions on firearms, and the rights language critics use.
const GUN_RESTRICT = String.raw`(?:(?:universal |expanded |enhanced |federal )?background checks?|red[- ]flag laws?|(?:an? )?(?:assault weapons?|gun) bans?|(?:a |the )?(?:prospective |federal )?ban on assault weapons|safe(?:ly)? (?:and securely )?stor\w+|secure storage|waiting periods?|(?:common[- ]sense |comprehensive |stronger )?gun (?:safety|violence prevention) (?:laws?|legislation|bills?|measures?|reforms?|package)|gun (?:control|reform) (?:laws?|legislation|bills?|measures?)|(?:the )?gun show loophole|(?:the )?charleston loophole|Ethan['’]s Law|(?:the )?Bipartisan Safer Communities Act)`;
const GUN_RIGHTS_HARM = String.raw`(?<!\b(?:without|not|never|no|avoid|avoiding|while not)\s+)\b(?:strip\w{0,4} away|infring\w{0,3}|trampl\w{0,3}|violat\w{0,3}|attack\w{0,3} on|assault on|unconstitutional gun grab)\b[^.!?;]{0,60}?\b(?:(?:second|2nd) amendment|right to (?:keep and )?bear arms|gun rights|gun owners|(?:the )?rights of (?:law-abiding|millions|gun owners|americans)|rights of millions)`;
// A restriction stated as a requirement on gun owners or a closed path to a gun.
const GUN_REQUIRE = String.raw`(?:\brequir\w{0,3} (?:all )?(?:gun owners|firearm owners|gun dealers|licensed dealers) to\b|\bclos\w{0,3}\b${FGAP}\bloopholes?\b[^.!?;]{0,60}?\b(?:firearms?|guns?|weapons)\b|\b(?:alert\w{0,3}|notif\w{0,3})\b[^.!?;]{0,100}?\b(?:attempts? to|tr(?:y|ies|ying) to) (?:buy|purchase|obtain|acquire) (?:a )?(?:gun|firearm)s?\b|\bmandat\w{0,3} (?:the )?reporting of lost (?:and|or) stolen (?:firearms|guns)\b)`;
// Someone buying a gun or passing a check: an event, not a policy.
const GUN_EVENT = String.raw`\b(?:(?:legally |illegally )?(?:purchased|bought|obtained|acquired)\b[^.!?;]{0,40}?\b(?:guns?|firearms?|rifles?|weapons?|handguns?)\b|pass(?:es|ed|ing)? (?:(?:a|the|his|her|their|all|federal|multiple|several|each) )*background checks?(?: each time| every time)?\b|(?:the |a )?(?:shooter|gunman|suspect|attacker|killer)\b[^.!?;]{0,80}?\b(?:purchased|bought|used|obtained|opened fire|killed|shot|fired)\b)`;
// "doing nothing to reduce gun violence", "the failure of this legislation to prevent mass shootings": criticism of a bill.
const GUN_BILL_FAILS = String.raw`\b(?:do(?:es|ing)?|did|will do|would do) (?:absolutely )?(?:nothing|little)(?: at all)? to (?:reduce|prevent|stop|curb|address|end)\b|\bfailure of (?:this|the) (?:bill|legislation|law|package|measure)s? to (?:reduce|prevent|stop|curb|address|end)\b`;

// Pro-life side (support on pro_life, oppose on pro_choice).
const ABORTION_LIFE_FRAMES = [
  String.raw`\b(?:${BEHIND_V}|protect\w{0,3}|defend\w{0,3})\b${FGAP}${PRO_LIFE_BILLS}`,
  String.raw`\bhold\w{0,3}\b[^.!?;]{0,60}?\babortion (?:industry|providers?|clinics?|pharmacies|drugs?|drug (?:makers|manufacturers|companies))\b[^.!?;]{0,40}?\baccountable\b`,
  String.raw`\b(?:exclud\w{0,3}|defund\w{0,3}|separat\w{0,3})\b[^.!?;]{0,30}?\b(?:abortion providers?|planned parenthood|the abortion industry)\b`,
  String.raw`\b(?:ban\w{0,4}|prohibit\w{0,3}|outlaw\w{0,3}|pull\w{0,3})\b (?:the )?(?:(?!(?:restrictions?|limits?|bans?)\b)\w+ ){0,3}?${ABORTION_DRUG}`,
  String.raw`\b(?:barbaric|extreme|radical|horrific|gruesome)\b[^.!?;]{0,80}?\b(?:efforts?|attempts?|laws?|polic(?:y|ies)|push)\b[^.!?;]{0,60}?\bto ${EXPAND_V}\b[^.!?;]{0,20}?\babortion`,
  String.raw`\b(?:restor\w{0,3}|reinstat\w{0,3}|strengthen\w{0,3}|enforc\w{0,3}|requir\w{0,3})\b[^.!?;]{0,40}?\b(?:oversight|safeguards|safety (?:protocols|standards|requirements)|in-person dispensing|REMS)\b[^.!?;]{0,30}?\b${ABORTION_DRUG}`,
  String.raw`\b${AGAINST_V}\b${FGAP}\b${EFFORT_N}\b${BY_ACTOR}${REL_CLAUSE}${FGAP}\b${EXPAND_V}\b${FGAP}${ABORTION_RIGHT}`,
  String.raw`\b(?:concern\w{0,3}|worr\w{0,4}|alarm\w{0,3}|troubl\w{0,3}|oppos\w{0,3}|condemn\w{0,3}|criticiz\w{0,3})\b[^.!?;]{0,140}?\b(?:their|the administration['’]s|democrats['’]|biden['’]s|the left['’]s) (?:\w+ )?(?:crusade|push|rush|scheme|agenda|quest|campaign|efforts?|attempts?) to ${EXPAND_V}\b[^.!?;]{0,30}?${ABORTION_RIGHT}`,
];
// Pro-choice side (support on pro_choice, oppose on pro_life).
const ABORTION_CHOICE_FRAMES = [
  String.raw`\b${AGAINST_V}\b${FGAP}\b${EFFORT_N}\b${BY_ACTOR}${REL_CLAUSE}${FGAP}\b${RESTRICT_V}\b${FGAP}${ABORTION_RIGHT}`,
  String.raw`\b(?:overturn\w{0,3}|repeal\w{0,3}|loss of|fall of|reversal of)\b[^.!?;]{0,30}?\broe(?: v\.? wade)?\b[^.!?;]{0,80}?\b(?:devastat\w*|harm\w*|dangerous|chaos|crisis|catastroph\w*|tragic|cruel|consequences|disaster\w*)`,
  String.raw`\b${AGAINST_V}\b${FGAP}${PRO_LIFE_BILLS}`,
  String.raw`\b(?:protect\w{0,3}|shield\w{0,3}|prevent\w{0,3}|block\w{0,3}|stop\w{0,4}|bar(?:s|red|ring)?|prohibit\w{0,3})\b[^.!?;]{0,60}?\b(?:searches|surveillance|prosecut\w+|investigat\w+|tracking|data|information|records)\b[^.!?;]{0,30}?\b(?:related to|relating to|involving|for|of|about) (?:seeking |obtaining |providing |an? )?abortions?\b`,
];
// Someone else's view or an incidental reference: never a side on either abortion key.
const ABORTION_VETO = [
  String.raw`\b(?:conservatives|republicans|democrats|progressives|liberals|those|people|groups|activists|advocates|opponents|supporters|critics|voters|anyone|others|many|lawmakers|politicians|extremists|americans)\s+who\s+(?:\w+\s+)?(?:oppose|support|favor|want|back)\w*\b`,
  String.raw`\b(?:related to|relating to|connected to|in connection with|involving)\s+(?:an? )?abortions?\b`,
  // "To that end, medication abortion now accounts for …": the idiom, not a call to end it.
  String.raw`\bto (?:that|this) end\b,?(?![^.!?;]{0,80}?\b(?:protect|defend|ban|restrict|oppos|support|codif|fight|champion)\w*\b)`,
  // "a job in a state that restricts access to abortion": the state acting, described.
  String.raw`\b(?:a|the) state that (?:\w+ )?(?:restricts?|bans?|limits?|criminaliz\w+|protects?|allows?)\b`,
  String.raw`\b(?:their|the administration['’]s|democrats['’]|biden['’]s|the left['’]s) (?:\w+ )?(?:crusade|push|rush|scheme|agenda|quest|campaign) to\b`,
];

// Gun-safety side (support on gun_safety, oppose on gun_rights). The gap may
// not run through a "with / using / passing …" means clause.
const GGAP = String.raw`(?:(?!\b(?:and|but|while|or|so|because|yet|then|instead|from|against|not|never|no|without|by|through|via|unlike|rather|with|using|requir\w*|pass\w*|expand\w*|support\w*|enact\w*|strengthen\w*|remov\w*|repeal\w*|elimination|rollback|defeat\w*|failure|overturn\w*|stop\w*|block\w*|kill\w*|oppos\w*|reject\w*|halt\w*)\b)[^.!?;:]){0,80}?`;
const GUN_CRITICIZED = String.raw`(?:${GUN_RESTRICT}|gun control|gun registr(?:y|ies|ation)|gun grabs?)`;
const GUN_SAFETY_FRAMES = [
  // "infringed upon by Democrats by passing … background check bills": someone else passing it.
  String.raw`(?<!\bby\s+(?:[\w'’-]+\s+){0,3})\b(?:${BEHIND_V}|requir\w{0,3}|expand\w{0,3}|strengthen\w{0,3}|reinstat\w{0,3}|enact\w{0,3})\b${FGAP}${GUN_RESTRICT}`,
  GUN_REQUIRE,
];
// Gun-rights side (oppose on gun_safety, support on gun_rights).
const GUN_RIGHTS_FRAMES = [
  String.raw`\b${AGAINST_V}\b${GGAP}${GUN_CRITICIZED}`,
  GUN_RIGHTS_HARM,
  String.raw`\b(?:right|rights)\b[^.!?;]{0,60}?\b(?:was|were|is|are|been) (?:again |being )?(?:infringed|trampled|violated|stripped)\b`,
  // R21d (2026-11-26), a negated harm: "<the right> shall not be infringed" defends the right.
  String.raw`\b(?:(?:second|2nd) amendment(?: rights)?|right to (?:keep and )?bear arms|gun rights|rights of (?:law-abiding|gun owners))\b[^.!?;]{0,40}?\b(?:must|should|shall|will|may|can)(?: not|n['’]t| never) (?:ever )?be (?:infringed|violated|trampled|abridged|stripped|curtailed|eroded|taken away)\b`,
  // …and the other harm verbs aimed at those rights ("curtail / erode / impinge on the rights of law-abiding citizens").
  String.raw`(?<!\b(?:without|not|never|no|avoid|avoiding|while not|that|which)\s+)\b(?:limit\w{0,3}|restrict\w{0,3}|curtail\w{0,3}|erod\w{0,3}|undermin\w{0,3}|imping\w{0,3}(?: on| upon)?)\b (?:(?:the|their|our) )?(?:(?:second|2nd) amendment rights|rights of (?:law-abiding|gun owners)|(?:second|2nd) amendment rights of)\b`,
  String.raw`\b(?:defund\w{0,3}|end\w{0,3}|eliminat\w{0,3}|stop\w{0,4}|block\w{0,3})\b[^.!?;]{0,40}?\b(?:programs?|polic(?:y|ies)|efforts?|rules?)\b (?:that|which) (?:discourag\w*|restrict\w*|burden\w*|infring\w*|limit\w*)\b[^.!?;]{0,60}?\b(?:second amendment|gun owners|right to (?:keep and )?bear arms|firearms?)`,
];
// Rhetoric about the other side, or gun violence put down to mental health: not a gun-safety stance.
const GUN_RHETORIC = String.raw`\b(?:no|little|insufficient) (?:statistically significant |credible |real |clear )?evidence\b|\bgun control (?:advocates|activists|lobby|groups|crowd|zealots|extremists)\b|\b(?:driving factors?|root causes?|real causes?)\b[^.!?;]{0,140}?\bmental health\b`;

const alt = (xs) => (xs && xs.length ? `(?:${xs.join("|")})` : null);
const act = (verbs, objs) => (objs && objs.length ? String.raw`\b${verbs}\b${GAP}\b${alt(objs)}` : null);

/** The vocabulary, one entry per issue key (cost_living / healthcare_costs keep their own rules in the core). */
export const ISSUE_TOPIC_VOCAB = {
  // ── Public lands & energy ──
  lands_preserve: { label: "Protect Public Lands", pos: "Protect public lands & wild places for future generations",
    terms: String.raw`public lands?|wild(?:erness|lands?| places)|national (?:parks?|monuments?|forests?)|conservation|open spaces?`,
    up: [String.raw`(?:our )?public lands?`, String.raw`wild(?:erness|lands?| places)`, String.raw`national (?:parks?|monuments?|forests?)`, String.raw`open spaces?`],
    upCon: [String.raw`(?:drilling|mining) on public lands?`],
    downCon: [String.raw`(?:national )?monuments?`, String.raw`wilderness protections?`],
    problems: [String.raw`(?:sell(?:ing)?|sale of|sell-?off of) (?:our )?public lands?`],
    protects: [String.raw`(?:national )?monument protections?`, String.raw`wilderness protections?`] },
  lands_balance: { label: "Balanced Land Use", pos: "Allow grazing, recreation and limited energy on public land while protecting core wild areas",
    terms: String.raw`multiple[- ]use|grazing|land management|public lands?|stewardship`,
    up: [String.raw`multiple[- ]use`, String.raw`responsible (?:stewardship|development) of (?:our )?public lands?`, String.raw`grazing(?: and| ,)? recreation`],
    pro: [String.raw`\b(?:balance|balancing)\b[^.!?]{0,60}\b(?:conservation|protection)\b[^.!?]{0,40}\b(?:grazing|recreation|energy|development)\b`] },
  lands_local: { label: "Local Land Control", pos: "Transfer more federal land decisions to states and county governments",
    terms: String.raw`federal lands?|land transfer|local control|state control|BLM|states'? rights`,
    up: [String.raw`(?:local|state|county) control (?:of|over) (?:federal |public )?lands?`],
    pro: [String.raw`\btransfer\w{0,3}\b[^.!?]{0,40}\bfederal lands?\b[^.!?]{0,30}\b(?:states?|count(?:y|ies)|local)`, String.raw`\breturn\w{0,3}\b[^.!?]{0,30}\blands?\b[^.!?]{0,20}\bto the states?`],
    problems: [String.raw`federal (?:land )?overreach`, String.raw`(?:washington|federal) bureaucrats`] },
  lands_keep_public: { label: "Keep Public Lands Public", pos: "Keep public lands in public hands — oppose selling or transferring federal land",
    terms: String.raw`public lands?|land sales?|land transfers?|public access|federal lands?`,
    up: [String.raw`public lands? in public hands`, String.raw`public access to (?:our )?(?:public )?lands?`],
    down: [String.raw`(?:the )?(?:sale|sell-?off|selling|transfer|disposal) of (?:our )?(?:public|federal) lands?`, String.raw`public land (?:sales?|sell-?offs?|transfers?)`],
    con: [String.raw`\b(?:sell(?:s|ing)?|transfer\w{0,3}|dispos\w{0,3} of)\b[^.!?]{0,30}\b(?:public|federal) lands?\b`],
    problems: [String.raw`(?:sell(?:ing)?|sale of|sell-?off of|privatiz\w+) (?:our )?public lands?`] },
  lands_energy: { label: "Energy & Resource Development", pos: "Expand domestic energy, mining & resource development",
    terms: String.raw`mining|drilling|resource development|critical minerals|energy development|oil and gas leas\w+`,
    up: [String.raw`(?:domestic )?(?:mining|drilling)`, String.raw`(?:resource|energy|mineral) development`, String.raw`critical minerals?(?: production| mining)?`, String.raw`(?:oil and gas|energy|mineral) leas(?:es|ing)`],
    // phase8-v3: a bare "ban" is not a drilling ban ("Stop … Act would ban corporations …").
    down: [String.raw`(?:leasing|drilling|mining|fracking|oil and gas) (?:bans?|moratori(?:um|a))`, String.raw`(?:bans?|moratori(?:um|a)) on (?:new )?(?:leasing|drilling|mining|fracking|oil and gas)`],
    downCon: [String.raw`(?:new )?(?:drilling|mining|oil and gas leas(?:es|ing))`] },
  property_rights: { label: "Private Property Rights", pos: "Protect private property rights and limit eminent-domain seizures",
    terms: String.raw`property rights|private property|eminent domain|takings|condemnation`,
    up: [String.raw`(?:private )?property rights`, String.raw`private property`, String.raw`property owners`, String.raw`landowners`],
    down: [String.raw`eminent domain(?: abuse)?`, String.raw`(?:regulatory )?takings`, String.raw`land grabs?`],
    problems: [String.raw`eminent domain abuse`, String.raw`land grabs?`, String.raw`seiz(?:e|ing|ure of) private (?:land|property)`] },

  // ── Taxes & government ──
  lower_taxes: { label: "Cut Income & Business Taxes", pos: "Cut income and business tax rates to shrink the size of government",
    terms: String.raw`income tax(?:es)?|business tax(?:es)?|corporate tax(?:es)?|tax rates?|tax cuts?|tax hikes?`,
    down: [String.raw`(?:income|business|corporate|capital gains) tax(?:es| rates?)?`, String.raw`tax rates`, String.raw`(?:the )?income tax`],
    downCon: [String.raw`tax cuts? for (?:the )?(?:wealthy|rich|billionaires|corporations)`],
    pro: [String.raw`\b(?:no|never)\b[^.!?]{0,20}\b(?:new )?(?:state )?income tax\b`, String.raw`\bmake\b[^.!?]{0,30}\btax cuts permanent\b`],
    con: [String.raw`\brais\w{0,3}\b${GAP}\b(?:taxes|tax rates|the corporate (?:tax )?rate) on (?:the )?(?:wealthy|rich|corporations|billionaires|top earners|millionaires)`],
    problems: [String.raw`tax hikes?`, String.raw`(?:the )?death tax`], protects: [String.raw`(?:the )?tax cuts`] },
  tax_middle_class: { label: "Middle-Class Tax Relief", pos: "Cut taxes for middle-class households through credits and a bigger standard deduction",
    terms: String.raw`middle[- ]class|working families|child tax credit|standard deduction|tax relief|take-home pay`,
    down: [String.raw`taxes (?:for|on) (?:the )?(?:middle[- ]class|working (?:families|people|class)|families)`, String.raw`middle[- ]class taxes`],
    up: [String.raw`(?:middle[- ]class )?tax relief`, String.raw`(?:the )?standard deduction`, String.raw`take-home pay`],
    upCon: [String.raw`taxes on (?:the )?(?:middle[- ]class|working families)`],
    problems: [String.raw`tax(?:es)? (?:hikes? )?on (?:the )?(?:middle[- ]class|working families)`] },
  gov_waste: { label: "Cut Waste, Not Services", pos: "Cut duplicate programs and improper payments before raising any taxes",
    terms: String.raw`waste(?:ful)?|fraud|improper payments|duplicat\w+ programs?|government efficiency|misuse of taxpayer (?:dollars|money)|looting of the (?:federal )?treasury|fleecing of (?:the )?taxpayers`,
    down: [String.raw`(?:wasteful |government |federal )?(?:waste|spending waste)`, String.raw`fraud(?:,| and)? waste`, String.raw`improper payments`, String.raw`duplicat\w+ programs?`, String.raw`wasteful spending`],
    up: [String.raw`government efficiency`],
    problems: [String.raw`waste,? fraud,? and abuse`, String.raw`wasteful (?:government |federal )?spending`, String.raw`improper payments`],
    outcome: String.raw`(?:billions|millions) (?:of dollars )?(?:in|of) (?:waste|wasteful spending|improper payments)|misuse of taxpayer (?:dollars|money)|looting of the (?:federal )?treasury|fleecing of (?:the )?taxpayers` },
  // oppose-gt-vocab (2026-11-28): mention terms only, from db/oppose-ground-truth-2026-11.json; the side lists are unchanged.
  gov_regulation: { label: "Cut Federal Red Tape", pos: "Cut the number and cost of federal regulations",
    terms: String.raw`red tape|regulations?|regulatory|bureaucra\w+|REINS|(?:energy )?efficiency standards?|laundry[- ]machine (?:efficiency )?standards?`,
    down: [String.raw`(?:federal |job-killing |burdensome |unnecessary )?(?:red tape|regulations|regulatory burdens?)`, String.raw`(?:the )?regulatory state`],
    up: [String.raw`(?:the )?REINS Act`, String.raw`regulatory (?:relief|reform)`],
    upCon: [String.raw`(?:new |stronger )?(?:federal )?(?:regulations|consumer protections) on`, String.raw`(?:the |these |our )?(?:(?:popular|appliance|energy|laundry[- ]machine) ){0,3}efficiency standards`],
    // oppose-gt-rules (2026-11-28): "I oppose this legislation" reads oppose when
    // a sentence within LINKED_WINDOW names the rollback of efficiency standards
    // the legislation would make (see LINKED OPPOSE).
    linkedCon: [String.raw`\bhid(?:e|es|ing) the most destructive deregulatory (?:votes|actions|measures)\b`, String.raw`\b(?:the )?most destructive deregulatory\b`, String.raw`\boppos(?:e|es|ed|ing)\b${GAP}\b(?:this|that|the) (?:legislation|bill|measure)\b`, String.raw`\b(?:urg|ask)\w{0,3} (?:all )?(?:of )?my colleagues to vote no\b`, String.raw`\bvot(?:e|ed|ing) no on (?:this|the|that) (?:bill|legislation|measure)\b`],
    linkedObj: [String.raw`\bREINS Act\b`, String.raw`\bMidnight Rules Relief Act\b`, String.raw`\b(?:gut(?:s|ted|ting)?|roll(?:s|ed|ing)? back|rollbacks? of|repeal\w{0,3}|weaken\w{0,3}|eliminat\w{0,3}|scrap(?:s|ped|ping)?)\b${GAP}\b(?:(?:popular|appliance|energy|laundry[- ]machine) ){0,3}efficiency standards?\b`],
    // oppose-gt-wave2 (2026-11-28): opposing the REINS Act by name, a bill number
    // allowed between ("I strongly oppose H.R. 427, the so-called … (REINS) Act").
    con: [String.raw`\b(?:strongly |firmly )?(?:oppos(?:e|es|ed|ing)|reject\w{0,3}|vot(?:e|es|ed|ing) against|block\w{0,3}|fight(?:s|ing)? against)\b (?:(?:H\.\s?R\.|S\.)\s?\d+,? )?(?:the )?(?:so-called )?(?:REINS Act|Regulations from the Executive in Need of Scrutiny(?: \(REINS\))? Act)`],
    problems: [String.raw`(?:job-killing |burdensome |costly )?(?:red tape|regulations)`, String.raw`regulatory overreach`],
    outcome: String.raw`(?:drowning|buried|strangled) in (?:red tape|regulations)` },
  gov_balance: { label: "Balance the Budget", pos: "Balance the budget using both targeted spending cuts and closing tax loopholes",
    terms: String.raw`balanced? (?:the )?budget|deficits?|tax loopholes|fiscal responsibility`,
    pro: [String.raw`\bbalanc\w{0,3}\b${GAP}\b(?:the |our |a )?(?:federal |state )?budget`, String.raw`\bbalanced budget(?: amendment)?\b`],
    down: [String.raw`(?:tax )?loopholes`],
    problems: [String.raw`(?:budget )?deficits?`] },
  gov_services: { label: "Invest in Public Services", pos: "Protect Social Security, Medicaid and public services — even if it means higher taxes on top earners",
    terms: String.raw`public services|medicaid|social security|safety net|fair share`,
    up: [String.raw`public services`, String.raw`(?:the )?safety net`, String.raw`medicaid`, String.raw`(?:taxes|tax rates) on (?:the )?(?:wealthy|top earners|millionaires|billionaires)`],
    pro: [String.raw`\b(?:pay|paying) (?:their|its) fair share\b`],
    down: [String.raw`cuts to (?:medicaid|public services|the safety net|social security)`],
    downCon: [String.raw`(?:public services|medicaid|the safety net)`],
    protects: [String.raw`medicaid`, String.raw`(?:the )?safety net`] },
  social_security: { label: "Protect Social Security & Medicare", pos: "Protect Social Security and Medicare benefits from cuts or privatization",
    terms: String.raw`social security|medicare|retirement age|earned benefits`,
    up: [String.raw`social security`, String.raw`medicare`, String.raw`(?:seniors'? |earned )benefits`],
    down: [String.raw`(?:any )?(?:cuts?|privatiz\w+) (?:to|of) (?:social security|medicare)`, String.raw`(?:benefit )?cuts? for seniors`],
    pro: [String.raw`\bfight\w{0,3}(?:\s+\w+){0,3}\s+against\s+(?:the |any )?(?:attacks?|cuts?|threats?) (?:on|to) (?:social security|medicare)\b`],
    con: [String.raw`\b(?:privatiz\w{0,3}|cut(?:s|ting)?)\b${GAP}\b(?:social security|medicare)\b`, String.raw`\brais\w{0,3}\b${GAP}\bthe retirement age\b`],
    protects: [String.raw`social security`, String.raw`medicare`] },
  national_debt: { label: "Tackle the National Debt", pos: "Bring down the national debt and stop running huge yearly deficits",
    terms: String.raw`national debt|federal debt|deficits?|debt ceiling|\$\d+ trillion`,
    down: [String.raw`(?:the |our )?(?:national |federal )?debt`, String.raw`(?:the |our )?(?:federal |budget )?deficits?`, String.raw`deficit spending`],
    problems: [String.raw`(?:the )?(?:national |federal )?debt`, String.raw`(?:runaway |reckless )?deficits?`],
    outcome: String.raw`(?:debt|deficits?) (?:is|are) (?:unsustainable|out of control|exploding|soaring)|\$\d+ trillion (?:in |of )?debt|bankrupt\w*|mortgaging (?:our|their) (?:children|kids)` },
  prop_tax: { label: "Property Tax Relief", pos: "Lower or cap property taxes so rising home values don’t tax families out of their homes",
    terms: String.raw`property tax(?:es)?|appraisals?|homestead exemption`,
    down: [String.raw`property tax(?:es| bills?| rates)?`, String.raw`appraisal (?:increases|caps?)`],
    up: [String.raw`(?:the )?homestead exemption`, String.raw`property tax relief`],
    pro: [String.raw`\b(?:eliminat\w{0,3}|abolish\w{0,3})\b${GAP}\bproperty tax(?:es)?\b`],
    problems: [String.raw`property tax(?:es| bills| hikes)`], outcome: COST_OUTCOME },
  sound_money: { label: "Gold & Sound Money", pos: "Let the treasury hold reserves in gold and silver, and let people pay the state in it",
    terms: String.raw`sound money|gold|silver|precious metals|bullion depository`,
    up: [String.raw`sound money`, String.raw`(?:gold|silver)(?: and silver)? (?:reserves|as legal tender|bullion)`, String.raw`(?:a |the )?(?:state )?bullion depository`],
    problems: [String.raw`(?:the )?(?:fed'?s? )?money printing`, String.raw`debasement`] },
  border_security: { label: "Strong Border & Enforcement", pos: "Finish border barriers and deport people here illegally",
    terms: String.raw`border|illegal (?:immigration|crossings|aliens|immigrants)|border wall|border patrol|ICE`,
    up: [String.raw`(?:the |our |southern )?border(?! towns| communities)`, String.raw`(?:the |a )?(?:border )?wall`, String.raw`border (?:patrol|agents|security|barriers?)`, String.raw`immigration (?:laws|enforcement)`],
    down: [String.raw`illegal (?:immigration|crossings|entry)`, String.raw`(?:the )?(?:border )?(?:invasion|crisis)`, String.raw`catch[- ]and[- ]release`, String.raw`open borders?`, String.raw`sanctuary (?:cities|policies)`],
    downCon: [String.raw`(?:the )?border wall`, String.raw`(?:mass )?deportations?`],
    problems: [String.raw`illegal (?:immigration|crossings)`, String.raw`(?:human|drug) trafficking`, String.raw`cartels?`, String.raw`open border`],
    outcome: String.raw`open borders?|wide[- ]open border|border (?:crisis|invasion)|invasion (?:at|on) (?:the|our) (?:southern )?border|record (?:number of )?(?:illegal )?crossings` },
  immig_legal: { label: "Modernize Legal Immigration", pos: "Expand and speed up merit-based and employment work visas",
    terms: String.raw`legal immigration|work visas?|H-?1B|H-?2[AB]|green cards?|visa backlog|merit-based`,
    up: [String.raw`legal immigration(?: system)?`, String.raw`(?:work|employment|H-?1B|H-?2[AB]|guest[- ]worker) visas?(?: programs?)?`, String.raw`merit-based immigration`, String.raw`green cards`],
    down: [String.raw`(?:the )?(?:visa|green card) backlogs?`],
    downCon: [String.raw`(?:H-?1B|work) visas?`, String.raw`legal immigration`],
    problems: [String.raw`(?:visa|green card) backlogs?`] },
  immig_balance: { label: "Secure Border + Legal Pathways", pos: "Pair strong border security with earned legal pathways",
    terms: String.raw`border security|legal pathways?|comprehensive immigration reform|bipartisan immigration`,
    pro: [String.raw`\bsecur\w{0,3}\b[^.!?]{0,40}\bborder\b[^.!?]{0,60}\b(?:legal pathways?|path(?:way)? to (?:citizenship|legal status)|fix(?:ing)? (?:our|the) (?:broken )?(?:legal )?immigration system)\b`, String.raw`\bcomprehensive immigration reform\b`, String.raw`\bbipartisan (?:border|immigration) (?:deal|bill|reform|solution)s?\b`] },
  immigration_reform: { label: "Pathways to Citizenship", pos: "Create earned pathways to citizenship for long-settled immigrants",
    terms: String.raw`path(?:way)?s? to citizenship|dreamers|DACA|undocumented|legal status`,
    up: [String.raw`(?:an? |earned )?path(?:way)?s? to (?:citizenship|legal status)`, String.raw`dreamers`, String.raw`DACA(?: recipients)?`, String.raw`(?:our )?immigrant (?:families|communities)`],
    upCon: [String.raw`(?:mass )?deportations?`],
    downCon: [String.raw`amnesty`, String.raw`DACA`, String.raw`path(?:way)?s? to citizenship`],
    con: [String.raw`\bno amnesty\b`],
    protects: [String.raw`DACA`, String.raw`(?:protections for )?dreamers`] },
  immig_fentanyl: { label: "Stop Fentanyl & Cartels", pos: "Crack down on fentanyl trafficking and the drug cartels behind it",
    terms: String.raw`fentanyl|cartels?|drug trafficking|overdoses?`,
    down: [String.raw`(?:the )?(?:flow of )?fentanyl`, String.raw`(?:the |drug |mexican )?cartels?`, String.raw`(?:drug|fentanyl) traffick\w+`],
    pro: [String.raw`\bdesignat\w{0,3}\b${GAP}\bcartels\b[^.!?]{0,30}\bterror`],
    problems: [String.raw`fentanyl(?: traffick\w+| poisonings?| deaths)?`, String.raw`(?:the )?cartels?`, String.raw`drug traffick\w+`],
    outcome: String.raw`fentanyl (?:is )?(?:killing|poisoning|pouring|flooding)|(?:killed|poisoned) by fentanyl|overdose deaths` },
  deportations: { label: "Mass Deportations & Border Security", pos: "Carry out large-scale deportations of people here illegally and lock down the border",
    terms: String.raw`deport\w*|removals?|illegal aliens|criminal aliens|ICE`,
    // polarity-v1: "mass deportation" on its own is the name of the policy, not
    // support for it — critics say it far more often than backers. Support needs
    // a verb behind it (frameSupport); condemning it is oppose (frameOppose).
    pro: [String.raw`\b(?:deport\w{0,3}|remov\w{0,3})\b${GAP}\b(?:illegal (?:aliens|immigrants)|criminal aliens|(?:those|people|everyone) (?:here|who came) illegally)`],
    // phase8-v3: ICE as the object of harm ("investigate ICE shootings") is not support for ICE.
    up: [String.raw`(?:mass )?deportations?`, String.raw`ICE(?! (?:shootings?|shot|raids?|detentions?|abuses?|violence|killings?|(?:agents?|officers?) (?:shot|killed))\b)(?: agents| enforcement)?`, String.raw`(?:the |our )?border`],
    downCon: [String.raw`(?:mass )?deportations?`, String.raw`ICE raids`],
    con: [String.raw`\babolish ICE\b`],
    frameSupport: [
      String.raw`\b(?:${BEHIND_V}|thank\w{0,3}|grateful (?:to|for)|defend\w{0,3}|stand(?:s|ing)? with|stood with|fully fund\w{0,3}|fund(?:s|ed|ing)?|expand\w{0,3}|carry(?:ing)? out|carried out|deliver\w{0,3})\b${FGAP}\b(?:(?:the )?(?:largest|mass[- ]) deportations?|deportation (?:operations?|efforts?|programs?)|ICE\b(?!['’]s)(?! (?:raids|abuses|detentions?|accountable|pay|out)\b))`,
    ],
    frameOppose: [
      String.raw`\b(?:${AGAINST_V}|end(?:s|ed|ing)?|abolish\w{0,3}|call(?:s|ed|ing)? for (?:an |the )?end (?:to|of)|demand\w{0,3}\b[^.!?;]{0,60}?\bhalt)\b${FGAP}\b${DEPORT_POLICY}`,
      String.raw`\b(?:protect\w{0,3}|defend\w{0,3}|shield\w{0,3}|safeguard\w{0,3}|keep\w{0,3})\b[^.!?;]{0,60}?\b(?:from|against)\b[^.!?;]{0,40}?\b${DEPORT_POLICY}`,
      String.raw`\b(?:hold\w{0,3} ICE (?:\w+ )?accountable|keep\w{0,3} ICE out|make ICE pay)\b`,
      // Counsel for people facing deportation: the opposite of a mass-removal program.
      String.raw`\b(?:bolster\w{0,3}|expand\w{0,3}|increas\w{0,3}|provid\w{0,3}|fund\w{0,3}|guarantee\w{0,2}|improv\w{0,3})\b[^.!?;]{0,40}?\b(?:immigration legal (?:aid|services)|legal (?:aid|representation|counsel) for (?:immigrants|individuals facing deportation|people facing deportation)|right to counsel)\b`,
    ],
    // Criticism of the policy, protection from it, or a description of it never reads as support.
    vetoSupport: [
      String.raw`${DEPORT_CRITIC}`,
      String.raw`\b(?:from|against|facing|fear of|risk of|threat of|without due process)\b[^.!?;]{0,30}?\b(?:mass |summary )?deportations?\b`,
      String.raw`\b(?:from|against|not|than) ICE\b|\bICE (?:accountable|pay|out)\b|\bICE['’]s (?:lawlessness|abuses|violence|thugs)\b`,
      String.raw`\bICE\b[^.!?;]{0,10}?\b(?:should|must|shall|will|can)(?:n['’]t| not| never)\b|\bICE\b[^.!?;]{0,10}?\b(?:should|must) (?:stop|leave|get out)\b`,
      String.raw`\b(?:prevent\w{0,3}|prohibit\w{0,3}|bar(?:s|red|ring)?|restrict\w{0,3}|limit\w{0,3}) ICE\b`,
      String.raw`\bnot (?:associated|involved|connected) with\b|\b(?:their|its) (?:\w+ )?(?:mass )?deportation (?:agenda|machine|campaign|plans?|operations?|efforts?)\b`,
      String.raw`\b(?:evidence|grounds|basis|justification)\b[^.!?;]{0,20}?\bsupporting\b|\bpreparations? for deportation\b|\b(?:ordered|forced|scheduled|slated|placed) (?:\w+ ){0,5}?(?:for |into |in )?(?:removal|deportation)(?: proceedings)?\b`,
    ],
    problems: [String.raw`criminal (?:illegal )?aliens`, String.raw`illegal aliens`] },
  gun_rights: { label: "Protect Gun Rights", pos: "Protect the Second Amendment and the right to bear arms",
    terms: String.raw`second amendment|2nd amendment|gun rights|right to bear arms|gun owners|firearms?`,
    up: [String.raw`(?:the |our )?(?:second|2nd) amendment(?: rights)?`, String.raw`(?:the )?right to (?:keep and )?bear arms`, String.raw`gun rights`, String.raw`(?:law-abiding )?gun owners`, String.raw`constitutional carry`],
    down: [String.raw`gun (?:control|grabs?|registr\w+|confiscation)`, String.raw`(?:assault weapons?|gun) bans?`, String.raw`red[- ]flag laws?`],
    upCon: [String.raw`(?:assault weapons?|gun) bans?`, String.raw`red[- ]flag laws?`, String.raw`(?:universal )?background checks`, String.raw`gun control`],
    downCon: [String.raw`assault weapons(?! bans?)`, String.raw`weapons of war`, String.raw`ghost guns`],
    // polarity-v1: backing a gun-safety measure is oppose here; criticising one is support.
    frameSupport: GUN_RIGHTS_FRAMES, frameOppose: GUN_SAFETY_FRAMES,
    vetoSupport: [GUN_EVENT], vetoOppose: [GUN_EVENT, GUN_BILL_FAILS, GUN_RHETORIC],
    protects: [String.raw`(?:the )?(?:second|2nd) amendment`, String.raw`(?:the )?right to bear arms`] },
  gun_balance: { label: "Rights + Common-Sense Safety", pos: "Keep legal gun ownership but require universal background checks and red-flag laws",
    terms: String.raw`common[- ]sense gun|background checks|red[- ]flag|responsible gun owners`,
    pro: [String.raw`\b(?:respect\w{0,3}|protect\w{0,3}|support\w{0,3}|uphold\w{0,3})\b[^.!?]{0,40}\b(?:second|2nd) amendment\b[^.!?]{0,80}\b(?:background checks|red[- ]flag|common[- ]sense)`, String.raw`\b(?:background checks|red[- ]flag laws?)\b[^.!?]{0,80}\b(?:second|2nd) amendment\b`, String.raw`\bcommon[- ]sense gun (?:safety|laws|reforms?)\b`] },
  gun_safety: { label: "Stronger Gun Safety Laws", pos: "Pass stronger gun safety laws to reduce gun violence",
    terms: String.raw`gun violence|gun safety|mass shootings?|background checks|assault weapons|red[- ]flag|ghost guns`,
    up: [String.raw`(?:stronger |common[- ]sense )?gun (?:safety|laws|reform)`, String.raw`(?:universal )?background checks`, String.raw`red[- ]flag laws?`, String.raw`safe storage`],
    down: [String.raw`gun violence`, String.raw`assault weapons(?! bans?)`, String.raw`weapons of war`, String.raw`ghost guns`, String.raw`(?:the )?gun show loophole`],
    upCon: [String.raw`constitutional carry`],
    downCon: [String.raw`(?:assault weapons?|gun) bans?`, String.raw`gun (?:control|safety) laws`, String.raw`red[- ]flag laws?`],
    // polarity-v1: criticising a gun-safety measure is oppose, never support; an
    // event (a purchase, a shooter, someone passing a check) is no side at all.
    frameSupport: GUN_SAFETY_FRAMES, frameOppose: GUN_RIGHTS_FRAMES,
    vetoSupport: [GUN_EVENT, GUN_BILL_FAILS, GUN_RHETORIC], vetoOppose: [GUN_EVENT],
    problems: [String.raw`gun violence`, String.raw`mass shootings?`, String.raw`school shootings?`],
    outcome: String.raw`(?:another|epidemic of|scourge of) (?:mass |school )?(?:shootings?|gun violence)|leading cause of death for (?:children|kids)` },

  // ── Education & families ──
  school_choice: { label: "School Choice & Education Freedom", pos: "Fund vouchers and charters so families can pick their school",
    terms: String.raw`school choice|vouchers?|charter schools?|education savings accounts?|ESAs?|education freedom|home ?school\w*|private schools?`,
    up: [String.raw`school choice`, String.raw`(?:school )?vouchers?`, String.raw`charter schools?`, String.raw`education (?:savings accounts?|freedom)`, String.raw`ESAs?`],
    pro: [String.raw`\bfunding (?:should )?follows? (?:the )?(?:child|student)s?\b`, String.raw`\bparents\b[^.!?]{0,20}\bright to choose\b[^.!?]{0,80}\b(?:home ?school|private school)`],
    upCon: [String.raw`public schools? (?:instead of|over|not) vouchers`],
    downCon: [String.raw`(?:school )?vouchers?`, String.raw`school choice`, String.raw`charter schools?`, String.raw`(?:education savings accounts?|ESAs?)`],
    con: [String.raw`\bvoucher scams?\b`],
    protects: [String.raw`school choice`, String.raw`(?:school )?vouchers?`, String.raw`charter schools?`] },
  edu_balance: { label: "Strengthen Every School", pos: "Fully fund public schools while letting some funding follow students to other options",
    terms: String.raw`every school|public schools?|school options|all students`,
    pro: [String.raw`\bpublic schools?\b[^.!?]{0,80}\b(?:charters?|choice|options|follow (?:the )?students?)\b[^.!?]{0,40}\b(?:both|as well|too|while|alongside)\b`, String.raw`\b(?:both|strong) public schools? and (?:school )?(?:choice|charters?|options)\b`, String.raw`\bevery (?:school|student)\b[^.!?]{0,40}\bwhether (?:public|they attend)`] },
  public_schools: { label: "Invest in Public Schools", pos: "Raise teacher pay and fund public schools and classrooms",
    terms: String.raw`public (?:schools?|education)|teachers?|teacher pay|classrooms?|school funding`,
    up: [String.raw`(?:our )?public (?:schools?|education)`, String.raw`teacher (?:pay|salaries)`, String.raw`(?:our )?teachers`, String.raw`classrooms?`, String.raw`school funding`, String.raw`(?:pre-?k|universal pre-?k)`],
    down: [String.raw`cuts to (?:our )?(?:public )?(?:schools|education)`, String.raw`(?:school )?vouchers?`, String.raw`voucher scams?`],
    downCon: [String.raw`(?:public )?(?:school|education) funding`, String.raw`(?:the )?department of education`],
    con: [String.raw`\b(?:abolish\w{0,3}|eliminat\w{0,3}|dismantl\w{0,3})\b${GAP}\b(?:the )?(?:federal )?department of education\b`],
    problems: [String.raw`(?:underfunded|overcrowded) (?:schools|classrooms)`, String.raw`teacher shortages?`],
    protects: [String.raw`(?:public )?(?:school|education) funding`, String.raw`(?:the )?department of education`],
    outcome: String.raw`underfunded (?:schools|classrooms)|overcrowded classrooms|teachers (?:are )?(?:underpaid|leaving)|teacher shortages?` },
  edu_college_cost: { label: "Lower College & Trade Costs", pos: "Make college and trade school affordable and cut student debt",
    terms: String.raw`college|student (?:loans?|debt)|tuition|trade schools?|higher education|pell grants?`,
    down: [String.raw`(?:the cost of )?(?:college|tuition)(?: costs)?`, String.raw`student (?:loan )?debt`, String.raw`student loans?`, String.raw`tuition`],
    up: [String.raw`pell grants?`, String.raw`(?:free|affordable|debt-free) (?:community )?college`, String.raw`trade schools?`, String.raw`(?:apprenticeships|workforce training)`],
    pro: [String.raw`\b(?:cancel\w{0,3}|forgiv\w{0,3}|forgive)\b${GAP}\bstudent (?:loan )?debt\b`, String.raw`\bmake\b[^.!?]{0,40}\b(?:college|tuition|trade school)\b[^.!?]{0,20}\b(?:affordable|free|tuition-free)\b`],
    problems: [String.raw`student (?:loan )?debt`, String.raw`(?:rising |soaring )?tuition`], outcome: COST_OUTCOME },
  edu_parental: { label: "Parental Rights in Schools", pos: "Give parents more say over curriculum, library materials and what their children are taught",
    terms: String.raw`parental rights|parents'? rights|curriculum|library (?:books|materials)|indoctrination|parents`,
    up: [String.raw`parental rights`, String.raw`parents'? rights`, String.raw`curriculum transparency`, String.raw`parents (?:a seat at the table|more say)`],
    pro: [String.raw`\bparents\b[^.!?]{0,20}\b(?:should|must|deserve|have the right)\b[^.!?]{0,40}\b(?:say|know|decide|control|right|choose)\b`, String.raw`\breturn\w{0,3}\b[^.!?]{0,20}\b(?:power|control)\b[^.!?]{0,30}\bparents\b`],
    down: [String.raw`(?:woke |political |radical )?indoctrination`, String.raw`(?:explicit|obscene|pornographic) (?:books|materials)`],
    downCon: [String.raw`book bans?`],
    con: [String.raw`\b(?:ban(?:ning)?|censor\w{0,3})\b${GAP}\bbooks\b`],
    problems: [String.raw`indoctrination`] },
  child_care: { label: "Affordable Child Care", pos: "Cut child-care costs and expand access to pre-K and early learning",
    terms: String.raw`child ?care|day ?care|pre-?k|early (?:learning|childhood)`,
    down: [String.raw`(?:the cost of )?child ?care(?: costs)?`, String.raw`day ?care costs`],
    up: [String.raw`(?:affordable |universal )?child ?care`, String.raw`(?:universal )?pre-?k`, String.raw`early (?:learning|childhood education)`, String.raw`head start`],
    pro: [String.raw`\bmake\b[^.!?]{0,40}\bchild ?care\b[^.!?]{0,20}\baffordable\b`],
    problems: [String.raw`child ?care (?:costs|deserts)`], protects: [String.raw`head start`], outcome: COST_OUTCOME },
  paid_leave: { label: "Paid Family & Medical Leave", pos: "Guarantee paid time off to care for a new baby or a sick loved one",
    terms: String.raw`paid (?:family |medical |sick )?leave|family leave|sick days`,
    up: [String.raw`paid (?:family(?: and medical)? |medical |sick |parental )?leave`, String.raw`(?:paid )?sick days`],
    downCon: [String.raw`paid (?:family |sick )?leave mandates?`] },
  family_support: { label: "Help Families with Kids", pos: "Expand the child tax credit and support to help with the cost of raising children",
    terms: String.raw`child tax credit|families with (?:kids|children)|cost of raising|baby bonus|new parents`,
    up: [String.raw`(?:the )?(?:expanded )?child tax credit`, String.raw`(?:support for |help for )?(?:working )?(?:families with (?:kids|children)|new parents|moms)`, String.raw`(?:WIC|diapers|formula)`],
    down: [String.raw`(?:the cost of raising (?:a family|kids|children))`],
    downCon: [String.raw`(?:the )?child tax credit`], protects: [String.raw`(?:the )?child tax credit`], outcome: COST_OUTCOME },

  // ── Health ──
  healthcare_market: { label: "Market-Based Healthcare", pos: "Lower costs through competition and price transparency",
    terms: String.raw`price transparency|competition|health savings accounts?|HSAs?|free[- ]market health|choice of (?:plans|doctors)`,
    up: [String.raw`(?:hospital |healthcare |health care )?price transparency`, String.raw`(?:more )?competition (?:in|among) (?:health|insurers|hospitals)`, String.raw`health savings accounts?`, String.raw`HSAs?`, String.raw`(?:patient|consumer) choice`, String.raw`short-term (?:health )?plans`],
    pro: [String.raw`\b(?:free[- ]market|market-based|patient-centered) (?:health ?care|solutions|reforms?)\b`],
    down: [String.raw`(?:government-run|socialized|single-payer) (?:health ?care|medicine)`, String.raw`obamacare`],
    upCon: [String.raw`(?:single-payer|medicare for all|a public option|government-run health ?care)`],
    problems: [String.raw`hidden (?:prices|fees)`, String.raw`hospital monopolies`] },
  health_drug_prices: { label: "Lower Prescription Drug Prices", pos: "Cap and negotiate prescription drug prices for patients",
    terms: String.raw`prescription drugs?|drug prices?|insulin|pharma\w*|PBMs?|medication costs?`,
    down: [String.raw`(?:the (?:cost|price) of )?(?:prescription )?drug (?:prices|costs)`, String.raw`(?:the (?:cost|price) of )?(?:prescription drugs|insulin|medications?)`, String.raw`insulin (?:costs|prices|co-?pays)`, String.raw`(?:PBM|pharma) (?:abuses|price gouging)`],
    up: [String.raw`(?:medicare )?drug price negotiation`, String.raw`(?:\$35 )?insulin caps?`],
    pro: [String.raw`\bnegotiat\w{0,3}\b${GAP}\b(?:lower )?(?:drug|prescription|medication) prices\b`],
    downCon: [String.raw`(?:medicare )?drug price negotiation`, String.raw`insulin caps?`],
    problems: [String.raw`(?:drug|prescription) price gouging`, String.raw`big pharma`, String.raw`PBMs?`, String.raw`pharmacy benefit managers`],
    protects: [String.raw`(?:medicare )?drug price negotiation`, String.raw`insulin caps?`], outcome: COST_OUTCOME },
  health_balance: { label: "Lower Costs, Keep Coverage", pos: "Lower costs by keeping private insurance while adding a public option to compete",
    terms: String.raw`public option|private insurance|keep (?:your|their) (?:plan|doctor|coverage)`,
    up: [String.raw`(?:a )?public option`],
    pro: [String.raw`\bkeep\w{0,3}\b[^.!?]{0,30}\b(?:private insurance|(?:their|your) (?:plan|doctor|coverage))\b[^.!?]{0,60}\bpublic option\b`],
    downCon: [String.raw`(?:a )?public option`] },
  healthcare: { label: "Expand Healthcare Access", pos: "Expand healthcare access and coverage for everyone",
    terms: String.raw`health ?care access|coverage|uninsured|medicaid expansion|affordable care act|ACA|universal health|medicare for all`,
    up: [String.raw`(?:access to )?(?:affordable |quality |universal )?health ?care(?: access| coverage)?(?: for (?:all|everyone|every))?`, String.raw`(?:health )?(?:coverage|insurance) for (?:all|everyone|millions)`, String.raw`medicaid(?: expansion)?`, String.raw`(?:the )?affordable care act`, String.raw`(?:the )?ACA`, String.raw`medicare for all`, String.raw`pre-?existing conditions? protections?`, String.raw`(?:people|patients) with pre-?existing conditions`],
    pro: [String.raw`\bexpand\w{0,3}\b${GAP}\bmedicaid\b`, String.raw`\bhealth ?care is a (?:human )?right\b`],
    down: [String.raw`cuts to medicaid`, String.raw`medicaid cuts`],
    downCon: [String.raw`(?:the )?(?:affordable care act|ACA|obamacare)`, String.raw`medicaid expansion`],
    con: [String.raw`\b(?:repeal\w{0,3}|scrap\w{0,4})\b${GAP}\bobamacare\b`],
    problems: [String.raw`(?:the )?uninsured rate`],
    protects: [String.raw`(?:the )?(?:affordable care act|ACA|medicaid|medicaid expansion)`, String.raw`(?:protections for )?pre-?existing conditions`],
    outcome: String.raw`(?:millions|\d+ (?:million|percent)) (?:of \w+ )?(?:are |remain |would lose |losing )?(?:uninsured|their (?:health )?(?:coverage|insurance))|lose (?:their )?(?:health )?(?:coverage|insurance)` },
  health_mental: { label: "Mental Health & Addiction", pos: "Expand mental-health care and fight the opioid and fentanyl crisis",
    terms: String.raw`mental health|addiction|opioids?|substance use|suicide|behavioral health|988`,
    up: [String.raw`mental (?:health(?: ?care| services| treatment)?)`, String.raw`(?:addiction|substance use|behavioral health) (?:treatment|services|care|recovery)`, String.raw`(?:the )?988 (?:crisis )?(?:line|lifeline)`, String.raw`suicide prevention`],
    down: [String.raw`(?:the )?(?:opioid|overdose|addiction) (?:crisis|epidemic)`, String.raw`overdose deaths`],
    problems: [String.raw`(?:the )?(?:opioid|overdose|addiction|mental health) (?:crisis|epidemic)`, String.raw`(?:veteran |youth )?suicides?`] },
  health_rural: { label: "Protect Rural Hospitals", pos: "Keep rural hospitals, maternity wards and emergency care open and funded",
    terms: String.raw`rural (?:hospitals?|health|clinics?)|maternity wards?|hospital closures?|labor and delivery`,
    up: [String.raw`rural (?:hospitals?|health ?care|clinics?|emergency care)`, String.raw`maternity (?:wards?|care)`, String.raw`labor and delivery`],
    down: [String.raw`(?:rural )?hospital closures?`],
    problems: [String.raw`(?:rural )?hospital closures?`, String.raw`maternity care deserts?`],
    outcome: String.raw`(?:rural )?hospitals? (?:are )?(?:closing|shutting down)|maternity care deserts?` },
  medical_freedom: { label: "Medical Freedom", pos: "Protect personal choice over vaccines and government medical mandates",
    terms: String.raw`medical freedom|vaccine mandates?|mandates?|informed consent|health freedom`,
    up: [String.raw`medical freedom`, String.raw`health freedom`, String.raw`informed consent`, String.raw`(?:religious |medical )?exemptions`],
    down: [String.raw`(?:covid |vaccine |mask )?mandates?`, String.raw`vaccine passports?`],
    pro: [String.raw`\b(?:unscientific|unconstitutional|illegal|unethical)(?:,? (?:and )?(?:unscientific|unconstitutional|illegal|unethical|covid(?:-19)?|vaccine|mask|travel))*,? mandates?\b`, String.raw`\bmandates? (?:are|is) (?:unconstitutional|illegal|unscientific)\b`, String.raw`\bdon['’]t think (?:anybody|anyone) should be forced to take\b[^.!?]{0,20}\bvaccin\w*`],
    upCon: [String.raw`vaccine (?:mandates?|requirements?)`],
    downCon: [String.raw`(?:religious |medical |vaccine )?exemptions`] },
  tobacco_nicotine: { label: "Tobacco & Vaping Rules", pos: "Tighten the rules on selling tobacco, vapes and nicotine products",
    terms: String.raw`tobacco|vap(?:es?|ing)|e-?cigarettes?|nicotine|menthol`,
    down: [String.raw`(?:youth |teen )?vaping`, String.raw`(?:flavored )?(?:vapes|e-?cigarettes|tobacco)(?: sales)?`, String.raw`menthol cigarettes`],
    up: [String.raw`tobacco 21`, String.raw`(?:stronger )?(?:tobacco|vaping|nicotine) (?:rules|regulations|restrictions|laws)`],
    problems: [String.raw`(?:youth |teen )?vaping`] },

  // ── Economy, trade & work ──
  econ_growth: { label: "Pro-Growth Deregulation", pos: "Roll back business regulations and keep taxes low to spur hiring and investment",
    terms: String.raw`economic growth|pro-growth|deregulation|job creators|investment|hiring`,
    up: [String.raw`(?:economic )?growth`, String.raw`(?:a )?pro-growth (?:agenda|economy|policies)`, String.raw`deregulation`, String.raw`job creators`],
    down: [String.raw`(?:job-killing |burdensome )?(?:business )?regulations`],
    pro: [String.raw`\bkeep\w{0,3}\b${GAP}\btaxes low\b`],
    problems: [String.raw`job-killing (?:regulations|policies)`] },
  econ_smallbiz: { label: "Help Small Businesses", pos: "Cut the licensing fees, permits and paperwork that fall hardest on small businesses",
    terms: String.raw`small business(?:es)?|entrepreneurs?|main street|occupational licens\w+`,
    up: [String.raw`(?:our |local )?small business(?:es| owners)?`, String.raw`entrepreneurs`, String.raw`main street`],
    down: [String.raw`(?:licensing|permit) (?:fees|requirements|burdens)`, String.raw`(?:occupational )?licensing (?:barriers|burdens)`, String.raw`paperwork`],
    problems: [String.raw`(?:licensing|permitting) (?:fees|barriers|burdens)`] },
  econ_trade: { label: "Protect American Jobs", pos: "Use tariffs and trade rules to defend American manufacturing",
    terms: String.raw`american (?:jobs|manufacturing|workers)|made in america|trade deals?|outsourcing|offshoring|across-the-board tariffs`,
    con: [String.raw`\b(?:across-the-board|blanket|universal) tariffs\b[^.!?]{0,20}\b(?:are|is) not the (?:way|answer)\b`],
    up: [String.raw`american (?:jobs|manufacturing|workers|industry)`, String.raw`made in america`, String.raw`(?:fair|reciprocal) trade`],
    down: [String.raw`outsourcing`, String.raw`offshoring`, String.raw`(?:bad|unfair) trade deals`],
    problems: [String.raw`outsourc\w+`, String.raw`(?:shipping|sending) (?:our |american )?jobs overseas`, String.raw`unfair trade(?: practices)?`],
    outcome: String.raw`jobs (?:shipped|sent) overseas|factories (?:closed|shut down)|hollowed out` },
  tariffs_china: { label: "Tariffs on China & Unfair Trade", pos: "Use tariffs to counter China and unfair trade practices",
    terms: String.raw`china|chinese|CCP|tariffs?|unfair trade`,
    up: [String.raw`tariffs on (?:china|chinese|the CCP)`, String.raw`(?:tough|strong) (?:tariffs|trade) (?:on|against) china`],
    pro: [String.raw`\b(?:stand\w{0,3} up to|counter\w{0,3}|confront\w{0,3}|get tough on|hold \w+ accountable)\b${GAP}\b(?:china|the CCP|communist china|beijing)\b`],
    downCon: [String.raw`tariffs on china`],
    problems: [String.raw`(?:china'?s|chinese|CCP) (?:cheating|theft|dumping|unfair trade)`, String.raw`(?:currency manipulation|intellectual property theft)`] },
  tariffs_growth: { label: "Tariffs & American Industry", pos: "Use tariffs to reshore manufacturing and protect American jobs",
    terms: String.raw`tariffs?|reshor\w+|onshor\w+|manufacturing|reciprocal`,
    up: [String.raw`(?:reciprocal |strategic )?tariffs(?! on (?:families|consumers))`],
    pro: [String.raw`\b(?:reshor\w{0,3}|onshor\w{0,3}|bring\w{0,3} back)\b${GAP}\b(?:manufacturing|factories|jobs|supply chains)\b`],
    downCon: [String.raw`(?:the )?tariffs`] },
  tariffs_prices: { label: "Tariffs & Household Prices", pos: "Shield families from tariff-driven price increases",
    terms: String.raw`tariffs?|tariff taxes?|import taxes?|trade war`,
    pro: [String.raw`\b(?:end\w{0,3}|stop\w{0,4}|repeal\w{0,3}|oppos\w{0,3}|reject\w{0,3}|block\w{0,3}|rescind\w{0,3}|roll\w{0,3} back|lower\w{0,3}|fight\w{0,3} against)\b${GAP}\b(?:the |these |his |reckless |chaotic )?(?:tariffs?|tariff taxes?|trade wars?)\b`, String.raw`\btariff (?:relief|exemptions)\b`],
    upCon: [String.raw`(?:the |new |more )?tariffs`],
    problems: [String.raw`tariff (?:taxes|price hikes|costs)`, String.raw`(?:reckless|chaotic) tariffs`],
    outcome: String.raw`tariffs? (?:are |is )?(?:raising|driving up|jacking up) (?:prices|costs)|(?:prices|costs) (?:are )?(?:up|rising|higher) (?:because of|from) (?:the )?tariffs|tariff tax on (?:families|consumers)` },
  tariffs_authority: { label: "Tariffs & Trade Authority", pos: "Keep Congress’s constitutional role over tariffs rather than unilateral executive tariff power",
    terms: String.raw`tariff (?:power|authority)|IEEPA|trade authority|congress'?s? (?:role|authority) over (?:tariffs|trade)|taxing (?:power|authority)`,
    pro: [String.raw`\b(?:taxing|tariff) (?:power|authority) is vested in (?:the house(?: of representatives)?|congress)\b`, String.raw`\b(?:restor\w{0,3}|reassert\w{0,3}|return\w{0,3}|protect\w{0,3}|defend\w{0,3})\b${GAP}\bcongress\w*\b[^.!?]{0,40}\b(?:tariffs?|trade)\b`, String.raw`\bcongress\b[^.!?]{0,30}\b(?:must|should) (?:approve|vote on|sign off on)\b[^.!?]{0,20}\btariffs?\b`, String.raw`\b(?:terminat\w{0,3}|end\w{0,3})\b${GAP}\b(?:the )?(?:tariff )?emergency\b`],
    upCon: [String.raw`(?:the )?president'?s? tariff (?:power|authority)`] },
  econ_balance: { label: "Balanced Prosperity", pos: "Support business growth but keep worker protections, overtime and benefit rules in place",
    terms: String.raw`worker protections|overtime|business growth|good-paying jobs`,
    pro: [String.raw`\b(?:business(?:es)?|growth|employers)\b[^.!?]{0,60}\b(?:and|while|but)\b[^.!?]{0,40}\b(?:protect\w{0,3}|keep\w{0,3})\b[^.!?]{0,30}\b(?:workers|worker protections|overtime)\b`] },
  econ_workers: { label: "Raise Wages & Protect Workers", pos: "Raise the minimum wage and protect workers from exploitation",
    terms: String.raw`minimum wage|wages?|workers|unions?|overtime|collective bargaining|labor`,
    up: [String.raw`(?:the )?(?:federal |state )?minimum wage`, String.raw`wages`, String.raw`(?:working people|workers|unions)(?:'? rights)?`, String.raw`(?:the right to )?(?:organize|collective bargaining)`, String.raw`(?:the )?PRO Act`, String.raw`overtime pay`],
    pro: [String.raw`\$\d+ (?:an hour|minimum wage)\b`],
    down: [String.raw`wage theft`, String.raw`union[- ]busting`, String.raw`worker exploitation`],
    downCon: [String.raw`(?:the )?minimum wage(?! increase)`, String.raw`unions`],
    con: [String.raw`\bright[- ]to[- ]work\b`],
    problems: [String.raw`wage theft`, String.raw`union[- ]busting`, String.raw`exploitation of workers`],
    protects: [String.raw`(?:the )?minimum wage`, String.raw`collective bargaining`, String.raw`overtime (?:pay|protections)`, String.raw`(?:union|worker) protections`],
    outcome: String.raw`poverty wages|wages (?:haven'?t|have not) kept up|work(?:ing)? (?:two|three|multiple) jobs` },
  econ_corp_account: { label: "Corporate Accountability", pos: "Use antitrust and anti-price-gouging enforcement to check large corporations",
    terms: String.raw`antitrust|monopol\w+|price gouging|corporate (?:greed|power|consolidation)|big corporations`,
    up: [String.raw`antitrust (?:enforcement|laws)`, String.raw`(?:corporate|big \w+) accountab\w+`],
    down: [String.raw`(?:corporate )?price gouging`, String.raw`monopol(?:ies|y|istic)`, String.raw`corporate (?:greed|consolidation|monopolies)`, String.raw`junk fees`],
    pro: [String.raw`\b(?:cannot|can['’]t|must not|should not) (?:continue to )?allow\b[^.!?]{0,40}\b(?:large |big |giant )?(?:corporations|companies|monopolies|wall street)\b[^.!?]{0,60}\bprice gouging\b`, String.raw`\bhold\w{0,3}\b[^.!?]{0,40}\b(?:corporations|big (?:corporations|tech|pharma|oil|banks?)|wall street)\b[^.!?]{0,20}\baccountable\b`, String.raw`\bbreak\w{0,3} up\b[^.!?]{0,30}\b(?:monopolies|big tech)\b`],
    problems: [String.raw`(?:corporate )?price gouging`, String.raw`monopolies`, String.raw`corporate greed`, String.raw`junk fees`] },
  rural_ag: { label: "Farmers & Rural Communities", pos: "Support family farms, ranchers and rural communities with fair prices and access",
    terms: String.raw`farm(?:ers|s|ing)?|ranch(?:ers|es)?|rural|agricultur\w+|farm bill|producers`,
    up: [String.raw`(?:our |family |america'?s )?(?:farmers|ranchers|family farms|farm families|producers)`, String.raw`rural (?:america|communities|texas|economies)`, String.raw`(?:american )?agriculture`, String.raw`(?:a |the )?farm bill`, String.raw`crop insurance`],
    problems: [String.raw`(?:low|unfair) (?:crop|cattle|commodity) prices`],
    outcome: String.raw`farmers (?:are )?(?:struggling|going bankrupt|losing)|family farms (?:are )?(?:disappearing|closing)` },
  farm_programs: { label: "Farm Bill & Farm Programs", pos: "Pass and fund the farm bill: commodity programs, crop insurance and farm support",
    terms: String.raw`farm bill|farm programs?|crop insurance|commodity programs?|reference prices|farm safety net|price loss coverage|agriculture risk coverage`,
    up: [String.raw`(?:a |the |a new |the new )?(?:five-year )?farm bill`, String.raw`crop insurance`, String.raw`(?:the )?farm safety net`],
    downCon: [String.raw`(?:the )?farm bill`, String.raw`(?:farm|commodity) (?:subsidies|programs)`] },
  dev_district_finance: { label: "Development Districts & Public Financing", pos: "Create special districts that capture tax revenue to finance stadiums, convention centers and development zones",
    terms: String.raw`(?:special|development|tax increment|redevelopment) districts?|TIF|stadium (?:financing|deal)|public financing`,
    up: [String.raw`(?:special |development |redevelopment )districts?`, String.raw`tax increment financing`, String.raw`(?:the )?(?:stadium|convention center|arena) (?:project|deal|district)`],
    downCon: [String.raw`(?:stadium|arena) (?:subsidies|deals|giveaways)`, String.raw`corporate (?:subsidies|welfare)`],
    con: [String.raw`\btaxpayer[- ]funded (?:stadiums?|arenas?)\b`] },
  infrastructure: { label: "Rebuild Roads & Bridges", pos: "Invest in roads, bridges, water systems and the power grid",
    terms: String.raw`infrastructure|roads|bridges|highways|power grid|water systems`,
    up: [String.raw`(?:our )?(?:crumbling )?(?:infrastructure|roads(?:,? and| and)? bridges|roads|bridges|highways)`, String.raw`(?:the |our )?(?:power )?grid`, String.raw`water (?:systems|pipes|infrastructure)`],
    pro: [String.raw`\b(?:rebuild\w{0,3}|repair\w{0,3}|fix\w{0,3})\b${GAP}\b(?:roads|bridges|infrastructure|highways)\b`],
    problems: [String.raw`crumbling (?:roads|bridges|infrastructure)`, String.raw`lead pipes`, String.raw`potholes`],
    outcome: String.raw`crumbling (?:roads|bridges|infrastructure)|(?:roads|bridges) (?:are )?(?:falling apart|crumbling)` },
  broadband: { label: "Universal Broadband", pos: "Bring fast, affordable internet to rural and underserved communities",
    terms: String.raw`broadband|high-speed internet|internet access|digital divide`,
    up: [String.raw`(?:rural |high-speed |affordable |universal )?broadband(?: access)?`, String.raw`(?:high-speed |affordable )?internet (?:access|service)`],
    down: [String.raw`(?:the )?digital divide`],
    problems: [String.raw`(?:the )?digital divide`], outcome: String.raw`(?:no|without|lack) (?:reliable )?(?:broadband|internet)` },
  transit: { label: "Public Transit & Transportation", pos: "Expand reliable public transit and modern transportation options",
    terms: String.raw`public transit|transit|rail|buses|light rail|high-speed rail|commut\w+`,
    up: [String.raw`(?:public |mass )?transit`, String.raw`(?:high-speed |light |passenger )?rail`, String.raw`(?:bus|transit) (?:service|systems|routes)`, String.raw`amtrak`],
    downCon: [String.raw`(?:high-speed |light )?rail (?:projects?|funding)`, String.raw`transit (?:funding|projects?)`] },
  water: { label: "Water Conservation", pos: "Conserve water and protect rivers and lakes",
    terms: String.raw`water conservation|great salt lake|rivers?|colorado river|drought|aquifers?`,
    up: [String.raw`(?:the )?great salt lake`, String.raw`(?:our )?(?:rivers|watersheds|aquifers|water supply)`, String.raw`water conservation`, String.raw`(?:the )?colorado river`],
    pro: [String.raw`\bconserv\w{0,3}\b${GAP}\bwater\b`],
    problems: [String.raw`(?:water )?waste`, String.raw`(?:the )?drying (?:of )?(?:the )?(?:great salt )?lake`],
    outcome: String.raw`(?:great salt )?lake (?:is )?(?:drying up|shrinking|disappearing)|record low (?:water|lake) levels` },
  // Great Salt Lake is a more specific key under Water Conservation. Water keeps
  // its "great salt lake" terms so existing routing and scores are unchanged.
  // Cards already filed under water are not moved.
  great_salt_lake: { label: "Great Salt Lake", pos: "Keep the Great Salt Lake from drying up — water for the lake, dust and wildlife protection",
    terms: String.raw`great salt lake|gsl (?:dust|wetlands?|inflows?)|exposed (?:lakebed|lake bed)|farmington bay`,
    up: [String.raw`(?:the )?great salt lake`, String.raw`(?:lake|gsl) (?:inflows?|levels?)`, String.raw`(?:the )?(?:exposed )?lakebed`],
    problems: [String.raw`(?:the )?drying (?:of )?(?:the )?great salt lake`, String.raw`(?:great salt lake|gsl) dust`, String.raw`exposed (?:lakebed|lake bed)`],
    outcome: String.raw`(?:the )?great salt lake (?:is )?(?:drying up|shrinking|disappearing)|record low (?:great salt )?lake levels` },
  water_storage: { label: "Water Storage & Infrastructure", pos: "Build reservoirs, pipelines and recycling to secure future water supply",
    terms: String.raw`reservoirs?|water (?:storage|supply|infrastructure|projects?)|pipelines?|desalination|water recycling`,
    up: [String.raw`(?:new )?reservoirs?`, String.raw`water (?:storage|supply|infrastructure|projects?|pipelines?)`, String.raw`desalination`, String.raw`water (?:recycling|reuse)`],
    problems: [String.raw`water shortages?`], outcome: String.raw`(?:running out of|short on) water|water shortages?` },
  enviro_balance: { label: "Practical Stewardship", pos: "Protect clean air and water while keeping responsible jobs in farming and energy",
    terms: String.raw`stewardship|clean air|clean water|all-of-the-above|responsible development`,
    pro: [String.raw`\b(?:clean (?:air|water)|environment)\b[^.!?]{0,60}\b(?:and|while|without)\b[^.!?]{0,40}\b(?:jobs|economy|farming|energy|livelihoods)\b`, String.raw`\bresponsible stewardship\b`, String.raw`\bcommon[- ]sense (?:environmental|conservation)\b`] },
  // oppose-gt-vocab (2026-11-28): mention terms only, from db/oppose-ground-truth-2026-11.json; the side lists are unchanged.
  climate_action: { label: "Climate Action & Clean Energy", pos: "Act on climate and invest in clean energy",
    terms: String.raw`climate(?: change| crisis)?|clean energy|renewables?|solar|wind (?:power|energy)|emissions|carbon|green new deal|clean power plan(?: 2\.0)?|power plant (?:carbon |emissions? |greenhouse gas )?(?:rules?|regulations?)|EPA(?:['’]s)? carbon (?:rules?|regulations?)`,
    up: [String.raw`clean (?:energy|power)(?: jobs)?`, String.raw`(?:solar|wind|renewable)(?: and wind| and solar)? (?:energy|power)`, String.raw`renewables`, String.raw`(?:the )?green new deal`, String.raw`climate (?:action|resilience|goals)`, String.raw`(?:the )?paris (?:climate )?(?:agreement|accord)`, String.raw`electric vehicles`],
    pro: [String.raw`\b(?:act\w{0,3} on|tackl\w{0,3}|fight\w{0,3}|address\w{0,3}|combat\w{0,3}|confront\w{0,3})\b${GAP}\bclimate(?: change| crisis)?\b`],
    down: [String.raw`(?:carbon |greenhouse(?: gas)? )?emissions`, String.raw`carbon pollution`],
    downCon: [String.raw`(?:the )?green new deal`, String.raw`(?:EV|electric vehicle) mandates?`, String.raw`clean energy (?:subsidies|tax credits)`, String.raw`(?:the )?paris (?:climate )?(?:agreement|accord)`],
    problems: [String.raw`climate change`, String.raw`(?:carbon )?pollution`, String.raw`(?:carbon |greenhouse gas )?emissions`, String.raw`(?:the )?climate crisis`],
    protects: [String.raw`clean energy (?:tax credits|investments|jobs)`, String.raw`(?:the )?inflation reduction act`],
    outcome: String.raw`climate (?:crisis|emergency)|(?:record|extreme) (?:heat|temperatures|wildfires|storms)|planet (?:is )?(?:burning|warming)` },
  enviro_energy: { label: "Energy Independence", pos: "Use every energy source — gas, nuclear and renewables — to keep power reliable and affordable",
    terms: String.raw`energy independen\w+|all-of-the-above|reliable (?:power|energy|grid)|grid reliability|nuclear`,
    up: [String.raw`(?:american |u\.?s\.? |energy )independen\w+`, String.raw`(?:an )?all-of-the-above (?:energy )?(?:approach|strategy|plan)`, String.raw`(?:a )?reliable (?:power|energy|grid|electricity)`, String.raw`grid reliability`, String.raw`nuclear (?:power|energy)`],
    problems: [String.raw`(?:rolling )?blackouts`, String.raw`grid failures?`, String.raw`(?:dependence|reliance) on foreign (?:oil|energy)`],
    outcome: String.raw`(?:rolling )?blackouts|grid (?:failed|failure|collapse)|lights (?:went|go) out` },
  energy_production: { label: "Expand Domestic Energy Production", pos: "Unleash American oil, gas and nuclear to lower energy prices and boost independence",
    terms: String.raw`oil|natural gas|drilling|fracking|pipelines?|LNG|energy production|fossil fuels?`,
    up: [String.raw`(?:american |domestic |u\.?s\.? )?(?:oil and (?:natural )?gas|energy) (?:production|industry|exports|dominance)`, String.raw`(?:american |domestic )?(?:oil|natural gas|LNG)(?! companies)`, String.raw`(?:new )?pipelines?(?: like keystone)?`, String.raw`fracking`, String.raw`(?:offshore )?drilling`],
    pro: [String.raw`\bdrill,? baby,? drill\b`],
    down: [String.raw`(?:the )?war on (?:american )?(?:energy|oil|gas|coal)`, String.raw`(?:drilling|fracking|LNG|leasing) (?:bans?|pauses?|moratori(?:um|a))`],
    downCon: [String.raw`fracking`, String.raw`(?:offshore |arctic )?drilling`, String.raw`fossil fuels?(?: subsidies)?`, String.raw`(?:new )?pipelines?`],
    con: [String.raw`\b(?:keep|leave) (?:it|fossil fuels|oil) in the ground\b`],
    problems: [String.raw`(?:the )?war on (?:american )?energy`, String.raw`(?:high )?(?:gas|energy) prices`, String.raw`foreign oil`],
    protects: [String.raw`(?:oil and gas|LNG|drilling) (?:leases|permits|exports)`] },
  disaster_resilience: { label: "Wildfire & Disaster Resilience", pos: "Prepare for wildfires, floods and droughts and speed up disaster recovery",
    terms: String.raw`wildfires?|floods?|flooding|hurricanes?|droughts?|disaster(?: relief| recovery)?|FEMA`,
    up: [String.raw`disaster (?:relief|recovery|preparedness|aid|resilience)`, String.raw`(?:wildfire|flood) (?:prevention|mitigation|protection|control|preparedness)`, String.raw`FEMA`, String.raw`(?:first responders|firefighters)`, String.raw`(?:flood|wildfire|drought) resilience`],
    downCon: [String.raw`FEMA`],
    con: [String.raw`\b(?:abolish\w{0,3}|eliminat\w{0,3}|dismantl\w{0,3})\b${GAP}\bFEMA\b`],
    problems: [String.raw`(?:catastrophic )?wildfires?`, String.raw`flood(?:ing|s)`, String.raw`fire risk`],
    protects: [String.raw`FEMA`, String.raw`disaster (?:aid|relief) funding`] },
  permitting_reform: { label: "Faster Permits & Reviews", pos: "Speed up federal permits by narrowing environmental review and setting firm deadlines",
    terms: String.raw`permitting|permits?|NEPA|environmental reviews?`,
    up: [String.raw`permitting reform`, String.raw`(?:faster|streamlined) (?:permits|permitting|reviews)`],
    pro: [String.raw`\b(?:speed\w{0,3} up|streamlin\w{0,3}|fast[- ]track\w{0,3}|reform\w{0,3})\b${GAP}\b(?:the )?(?:federal )?(?:permitting|permits|NEPA|environmental reviews?)\b`],
    down: [String.raw`permitting (?:delays|backlogs)`, String.raw`(?:endless|years-long) (?:reviews|delays|litigation)`],
    problems: [String.raw`permitting (?:delays|backlogs)`, String.raw`(?:endless|frivolous) (?:litigation|lawsuits|reviews)`],
    outcome: String.raw`(?:years|a decade) (?:to|just to) (?:get|approve|obtain) (?:a )?permits?|stuck in (?:permitting|review)` },

  // ── Housing ──
  housing: { label: "Housing Affordability", pos: "Make housing more affordable by boosting supply and lowering the cost to build and buy",
    terms: String.raw`housing|home prices|rent|mortgages?|homeownership|affordable homes?`,
    down: [String.raw`(?:the cost of |the price of )?(?:housing|homes|rent)(?: costs| prices)?`, String.raw`home prices`, String.raw`mortgage (?:rates|costs)`, String.raw`housing costs`],
    up: [String.raw`(?:affordable )?housing(?: supply)?`, String.raw`homeownership`],
    pro: [String.raw`\bmake\b[^.!?]{0,40}\b(?:housing|homes?|rent)\b[^.!?]{0,20}\baffordable\b`],
    problems: [String.raw`(?:the )?housing (?:crisis|shortage)`, String.raw`rent hikes?`, String.raw`(?:sky-?high )?(?:rents|home prices)`], outcome: COST_OUTCOME },
  housing_build: { label: "Build More Housing", pos: "Loosen zoning and permitting so more homes — including apartments — can be built",
    terms: String.raw`zoning|housing supply|build(?:ing)? (?:more )?homes|starter homes|apartments|ADUs?|density`,
    pro: [String.raw`\b(?:build\w{0,3}|built|construct\w{0,3})\b${GAP}\b(?:more |new |\d[\d,]* (?:new )?)?(?:homes|housing|housing units|apartments|starter homes)\b`, String.raw`\b(?:zoning|land[- ]use) reform\b`],
    up: [String.raw`housing (?:supply|construction)`, String.raw`(?:accessory dwelling units|ADUs)`],
    down: [String.raw`(?:exclusionary |restrictive )?zoning(?: laws| rules| restrictions)?`, String.raw`(?:parking|lot[- ]size) (?:mandates|minimums|requirements)`, String.raw`(?:red tape|barriers) (?:to|for|on) (?:building|construction|new homes)`],
    downCon: [String.raw`(?:high-density |new )?(?:apartments|density|housing developments?)`],
    problems: [String.raw`(?:the )?housing shortage`, String.raw`(?:exclusionary )?zoning`],
    outcome: String.raw`housing shortage|(?:not|aren'?t) building enough (?:homes|housing)|short (?:by )?[\d,.]+ (?:million )?(?:homes|units)` },
  housing_support: { label: "Affordable Housing & Renters", pos: "Fund affordable housing and protect renters with assistance and limits on evictions",
    terms: String.raw`renters?|tenants?|evictions?|rental assistance|affordable housing|section 8|public housing`,
    up: [String.raw`(?:renters|tenants)(?:'? rights| protections)?`, String.raw`rental assistance`, String.raw`(?:public |affordable |subsidized )housing(?: funding| programs)?`, String.raw`(?:section 8|housing (?:vouchers|choice vouchers))`, String.raw`rent (?:control|stabilization)`],
    down: [String.raw`(?:unfair |illegal |mass )?evictions`, String.raw`rent (?:gouging|hikes)`, String.raw`(?:corporate )?landlord (?:abuses|price-fixing)`],
    downCon: [String.raw`rent control`, String.raw`(?:public housing|housing voucher|rental assistance) (?:programs|funding)`],
    problems: [String.raw`evictions`, String.raw`rent gouging`, String.raw`(?:corporate )?landlord price-fixing`],
    protects: [String.raw`rental assistance`, String.raw`(?:section 8|housing vouchers)`, String.raw`tenant protections`],
    outcome: String.raw`(?:families|renters|tenants) (?:are )?(?:being )?(?:evicted|priced out)|eviction (?:crisis|wave)` },
  homeless: { label: "Homelessness Policy", pos: "Tackle homelessness with shelter, mental-health and addiction services, and keeping public spaces clear",
    terms: String.raw`homeless(?:ness)?|encampments?|unhoused|shelters?`,
    down: [String.raw`(?:the )?homeless(?:ness)?(?: crisis)?`, String.raw`(?:homeless )?encampments`],
    up: [String.raw`(?:homeless )?shelters?`, String.raw`(?:supportive|transitional) housing`, String.raw`(?:services|help) for (?:the )?(?:homeless|unhoused)`],
    problems: [String.raw`homeless(?:ness)?`, String.raw`(?:homeless )?encampments`],
    outcome: String.raw`homelessness (?:is )?(?:rising|soaring|out of control|crisis)|tent cities|(?:living|sleeping) on the streets?` },
  property_tax: { label: "Lower Property Taxes (Housing)", pos: "Cap property taxes so families and seniors can afford to stay in their homes",
    terms: String.raw`property tax(?:es)?|homestead|appraisals?|taxed out of (?:their|your) homes?`,
    down: [String.raw`property tax(?:es| bills| rates)?`],
    pro: [String.raw`\bproperty tax (?:caps?|relief|freeze)\b`, String.raw`\b(?:no one|nobody|seniors|families)\b[^.!?]{0,40}\btaxed out of (?:their|your) homes?\b`],
    problems: [String.raw`property tax(?:es| bills| hikes)`],
    outcome: String.raw`taxed out of (?:their|your) homes?|property tax(?:es| bills)? (?:are )?(?:too high|skyrocket\w*|soaring|crushing)` },
  housing_first_time: { label: "Help First-Time Buyers", pos: "Help first-time and young buyers afford their first home",
    terms: String.raw`first-time (?:home ?)?buyers?|first homes?|down payments?|starter homes?|young (?:families|buyers|people) (?:buy|own)`,
    up: [String.raw`first-time (?:home ?)?buyers`, String.raw`down payment (?:assistance|help|grants?)`, String.raw`starter homes`],
    pro: [String.raw`\bhelp\w{0,3}\b[^.!?]{0,40}\b(?:buy|afford|own) (?:their|a) first home\b`],
    problems: [String.raw`(?:sky-?high )?(?:down payments|mortgage rates)`],
    outcome: String.raw`(?:young (?:people|families|americans)|first-time buyers) (?:are )?(?:priced out|can'?t afford (?:a|to buy))|american dream (?:is )?out of reach` },

  // ── Justice & public safety ──
  back_police: { label: "Back Law Enforcement", pos: "Fund police and impose tougher penalties for violent crime",
    terms: String.raw`police|law enforcement|officers|cops|defund`,
    up: [String.raw`(?:our )?(?:police|law enforcement|officers|cops|men and women in blue)`, String.raw`police (?:funding|budgets)`, String.raw`the blue`],
    down: [String.raw`(?:efforts to |the movement to )?defund (?:the )?police`],
    downCon: [String.raw`police (?:funding|budgets)`],
    con: [String.raw`\bdefund\w{0,3}\b${GAP}\b(?:the )?police\b`],
    protects: [String.raw`police (?:funding|budgets)`, String.raw`qualified immunity`] },
  tough_on_crime: { label: "Tough on Crime", pos: "Crack down on crime with strong policing and tougher sentences for offenders",
    terms: String.raw`crime|criminals|violent offenders|sentences?|bail|prosecut\w+`,
    up: [String.raw`(?:tougher|stiffer|longer|mandatory) (?:sentences|penalties|minimums)`, String.raw`public safety`, String.raw`law and order`, String.raw`bail reform that keeps`],
    down: [String.raw`(?:violent |repeat )?crime`, String.raw`(?:violent |repeat |career )?(?:criminals|offenders)`, String.raw`(?:soft-on-crime |rogue )?(?:prosecutors|DAs)`, String.raw`(?:cashless |no-cash )bail`, String.raw`carjackings?`],
    pro: [String.raw`\b(?:lock\w{0,3} up|put\w{0,4} away|prosecut\w{0,3})\b${GAP}\b(?:violent |repeat |dangerous )?(?:criminals|offenders|predators)\b`],
    problems: [String.raw`(?:violent |rising |repeat )?crime(?: waves?)?`, String.raw`(?:cashless |no-cash )bail`, String.raw`carjackings?`, String.raw`soft-on-crime policies`],
    outcome: String.raw`crime (?:is )?(?:rising|soaring|out of control|surging)|(?:revolving[- ]door|catch[- ]and[- ]release) justice|(?:violent )?criminals (?:are )?(?:back )?on the streets` },
  justice_balance: { label: "Safe & Fair Justice", pos: "Fund police while adding training, body cameras and accountability for misconduct",
    terms: String.raw`police accountability|body cameras|de-?escalation|police training|police reform`,
    pro: [String.raw`\b(?:fund\w{0,3}|support\w{0,3}|back\w{0,3})\b[^.!?]{0,30}\b(?:police|law enforcement)\b[^.!?]{0,60}\b(?:training|body cameras|accountab\w+|de-?escalation)\b`],
    up: [String.raw`body cameras`, String.raw`(?:de-?escalation|police) training`, String.raw`police accountability`] },
  justice_reform: { label: "Criminal Justice Reform", pos: "Reform sentencing and reduce mass incarceration",
    terms: String.raw`criminal justice reform|mass incarceration|sentencing reform|mandatory minimums|reentry|private prisons|cash bail`,
    up: [String.raw`(?:criminal justice|sentencing|bail|police) reform`, String.raw`(?:second chances|reentry programs|the first step act)`, String.raw`(?:record|expungement) (?:sealing|relief)`],
    down: [String.raw`mass incarceration`, String.raw`mandatory minimums`, String.raw`(?:for-profit |private )prisons`, String.raw`cash bail`, String.raw`qualified immunity`],
    upCon: [String.raw`mandatory minimums`, String.raw`(?:tougher|longer) sentences`],
    problems: [String.raw`mass incarceration`, String.raw`(?:racial )?disparities in (?:sentencing|policing)`, String.raw`police misconduct`] },
  cannabis_reform: { label: "Cannabis Reform", pos: "Legalize or decriminalize cannabis and clear past low-level convictions",
    terms: String.raw`cannabis|marijuana|weed|THC|hemp`,
    pro: [String.raw`\b(?:legaliz\w{0,3}|decriminaliz\w{0,3}|deschedul\w{0,3}|reschedul\w{0,3})\b${GAP}\b(?:cannabis|marijuana)\b`, String.raw`\b(?:expung\w{0,3}|clear\w{0,3})\b${GAP}\b(?:past |low-level )?(?:cannabis|marijuana) (?:convictions|records|offenses)\b`],
    up: [String.raw`(?:medical )?(?:cannabis|marijuana)(?: legalization| reform| access)`],
    downCon: [String.raw`(?:recreational )?(?:cannabis|marijuana|THC)(?! convictions)`, String.raw`(?:legal |recreational )?(?:cannabis|marijuana) (?:legalization|sales)`],
    problems: [String.raw`(?:cannabis|marijuana) (?:arrests|convictions)`] },

  // ── Rights & values ──
  pro_life: { label: "Pro-Life Protections", pos: "Protect the unborn and limit abortion",
    terms: String.raw`abortion|unborn|pro-life|right to life|heartbeat`,
    up: [String.raw`(?:the )?(?:unborn|preborn)(?: children| babies| life)?`, String.raw`(?:the )?(?:sanctity|right to) (?:of )?life`, String.raw`(?:the )?heartbeat (?:bill|act|law)`, String.raw`pro-life (?:laws|protections|values|causes?)`, String.raw`pregnancy (?:resource|care) centers`],
    // polarity-v1: the provider, the industry, the drug or a Born-Alive bill is not "abortion" itself.
    down: [String.raw`(?:late-term |taxpayer-funded |elective )?abortions?(?! (?:rights|access|care|bans?))${ABORTION_NOT_ACT}`],
    upCon: [String.raw`abortion (?:rights|access|care)`, String.raw`reproductive (?:rights|freedom)`, String.raw`(?:the right to )?(?:an )?(?<!attempted |survived an |survive an |surviving an )abortion${ABORTION_NOT_ACT}`, String.raw`roe(?: v\.? wade)?`],
    downCon: [String.raw`abortion bans?`],
    frameSupport: ABORTION_LIFE_FRAMES, frameOppose: ABORTION_CHOICE_FRAMES, vetoSupport: ABORTION_VETO, vetoOppose: ABORTION_VETO,
    protects: [String.raw`(?:the )?hyde amendment`, String.raw`pro-life protections`] },
  repro_balance: { label: "Limits With Exceptions", pos: "Allow early-term access with limits and clear exceptions",
    terms: String.raw`exceptions|rape (?:and|or) incest|life of the mother|first trimester|15 weeks`,
    pro: [String.raw`\bexceptions? for\b[^.!?]{0,40}\b(?:rape|incest|life of the mother|health of the mother|the mother'?s (?:life|health))\b`, String.raw`\b(?:15|twelve|12|fifteen)[- ]weeks?\b[^.!?]{0,40}\b(?:limit|ban|protections?)\b`] },
  pro_choice: { label: "Protect Reproductive Rights", pos: "Protect abortion access and reproductive freedom",
    terms: String.raw`abortion|reproductive (?:rights|freedom|health)|roe|pro-choice|ivf|contraception`,
    up: [String.raw`(?:abortion|reproductive) (?:rights|access|freedom|health ?care|care)`, String.raw`(?:a woman'?s |women'?s )?right to choose`, String.raw`(?:the |a |her )?(?:constitutional |federal )?right to (?:an? )?abortion`, String.raw`roe(?: v\.? wade)?`, String.raw`(?:access to )?(?:IVF|contraception|birth control)`, String.raw`(?:the )?(?:women'?s health protection act)`],
    pro: [String.raw`\bcodif\w{0,3}\b${GAP}\broe\b`],
    down: [String.raw`(?:extreme |total |near-total |six-week )?abortion bans?`, String.raw`(?:government |politicians'?) (?:interference|control over women'?s bodies)`],
    upCon: [String.raw`(?:the )?(?:unborn|preborn)`, String.raw`(?:the )?heartbeat (?:bill|act|law)`, String.raw`abortion bans?`],
    downCon: [String.raw`(?:late-term |taxpayer-funded |elective )?abortions?(?! (?:rights|access|care|bans?))${ABORTION_NOT_ACT}`],
    frameSupport: ABORTION_CHOICE_FRAMES, frameOppose: ABORTION_LIFE_FRAMES, vetoSupport: ABORTION_VETO, vetoOppose: ABORTION_VETO,
    problems: [String.raw`(?:extreme )?abortion bans?`],
    protects: [String.raw`abortion (?:rights|access)`, String.raw`roe`, String.raw`(?:access to )?(?:IVF|contraception)`] },
  religious_liberty: { label: "Religious Liberty Focus", pos: "Protect religious freedom and conscience rights",
    terms: String.raw`religious (?:liberty|freedom)|conscience|faith|churches|people of faith`,
    up: [String.raw`religious (?:liberty|freedom|expression)`, String.raw`(?:the )?(?:freedom|right) (?:of|to) (?:religion|worship)`, String.raw`conscience (?:rights|protections)`, String.raw`(?:people of faith|churches|faith-based (?:groups|organizations))`],
    down: [String.raw`(?:attacks|assaults|discrimination) on (?:people of )?faith`, String.raw`(?:anti-christian|anti-religious) (?:bias|discrimination)`],
    problems: [String.raw`(?:attacks|war) on (?:religious liberty|people of faith|christians)`] },
  rights_balance: { label: "Equal Treatment for All", pos: "Protect equal treatment in jobs and housing while protecting religious conscience",
    terms: String.raw`equal treatment|nondiscrimination|fairness for all|religious conscience`,
    pro: [String.raw`\b(?:equal treatment|nondiscrimination|anti-discrimination)\b[^.!?]{0,80}\b(?:religious (?:liberty|freedom|conscience)|people of faith)\b`, String.raw`\b(?:religious (?:liberty|freedom|conscience))\b[^.!?]{0,80}\b(?:equal treatment|nondiscrimination|anti-discrimination)\b`, String.raw`\bfairness for all\b`] },
  lgbtq_rights: { label: "Protect LGBTQ+ Rights", pos: "Protect LGBTQ+ rights and anti-discrimination laws",
    terms: String.raw`LGBTQ\+?|gay|lesbian|transgender|trans (?:people|youth|kids|americans)|marriage equality|equality act`,
    up: [String.raw`LGBTQ\+?(?: rights| americans| people| community| texans| youth)?`, String.raw`(?:the )?equality act`, String.raw`marriage equality`, String.raw`trans(?:gender)? (?:rights|people|youth|kids|americans)`],
    down: [String.raw`(?:anti-LGBTQ\+?|anti-trans) (?:bills|laws|attacks|discrimination)`, String.raw`discrimination against (?:LGBTQ\+?|gay|trans)`],
    downCon: [String.raw`(?:gender[- ]affirming care|gender ideology|transgender (?:surgeries|procedures))`, String.raw`(?:the )?equality act`],
    problems: [String.raw`(?:anti-LGBTQ\+?|anti-trans) (?:bills|laws|attacks|hate|discrimination)`] },
  free_speech: { label: "Free Speech Protections", pos: "Protect free speech and limit government and Big Tech censorship",
    terms: String.raw`free speech|first amendment|censorship|freedom of speech`,
    up: [String.raw`(?:free speech|freedom of speech|the first amendment)`],
    down: [String.raw`(?:government |big tech |online )?censorship`, String.raw`(?:the )?censorship(?:-industrial)? (?:complex|regime)`],
    problems: [String.raw`(?:big tech |government )?censorship`, String.raw`(?:de-?platforming|shadow-?banning)`] },
  end_dei: { label: "End DEI Programs", pos: "End diversity, equity and inclusion mandates in government and schools in favor of merit",
    terms: String.raw`DEI|diversity,? equity,? (?:and )?inclusion|merit|woke`,
    down: [String.raw`DEI(?: programs| offices| mandates| bureaucracy)?`, String.raw`diversity,? equity,? (?:and )?inclusion(?: programs| mandates)?`, String.raw`woke (?:ideology|policies|agenda)`],
    up: [String.raw`merit(?:-based (?:hiring|admissions|systems))?`, String.raw`colorblind`],
    upCon: [String.raw`DEI(?: programs| initiatives)?`, String.raw`diversity,? equity,? (?:and )?inclusion`],
    protects: [String.raw`DEI(?: programs| offices)?`, String.raw`diversity(?:,| and) inclusion programs`] },

  // ── Foreign policy & defense ──
  strong_defense: { label: "Peace Through Strength", pos: "Maintain the strongest military and stand firm abroad",
    terms: String.raw`military|defense|armed forces|troops|national security|peace through strength`,
    up: [String.raw`(?:our |a strong |the strongest )?(?:military|armed forces|national defense|defense)(?: budget| spending| readiness)?`, String.raw`(?:our )?troops`, String.raw`peace through strength`, String.raw`(?:military )?readiness`],
    pro: [String.raw`\bpeace through strength\b`],
    downCon: [String.raw`(?:the )?(?:military|defense|pentagon) (?:budget|spending)`],
    protects: [String.raw`(?:the )?(?:military|defense) (?:budget|readiness)`],
    outcome: String.raw`(?:military|readiness) (?:is )?(?:weakened|hollowed out|falling behind)|(?:china|adversaries) (?:are )?(?:outpacing|outbuilding)` },
  foreign_balance: { label: "Strategic Engagement", pos: "Keep a strong military but lead through NATO and allied diplomacy",
    terms: String.raw`NATO|allies|alliances|diplomacy|partners`,
    up: [String.raw`(?:our )?(?:NATO|allies|alliances|partners)(?: and partners| and allies)?`, String.raw`(?:american |u\.?s\.? )?(?:leadership|diplomacy) (?:abroad|in the world)`],
    pro: [String.raw`\b(?:strong military|strength)\b[^.!?]{0,60}\b(?:allies|NATO|diplomacy)\b`],
    downCon: [String.raw`NATO`],
    con: [String.raw`\b(?:withdraw\w{0,3}|leav\w{0,3}|pull\w{0,3} out of)\b${GAP}\bNATO\b`] },
  restraint: { label: "Diplomacy & Restraint", pos: "Prioritize diplomacy and limit foreign military intervention",
    terms: String.raw`diplomacy|endless wars?|forever wars?|military intervention|restraint`,
    up: [String.raw`diplomacy(?: first)?`, String.raw`(?:military )?restraint`, String.raw`(?:a )?ceasefire`, String.raw`peace (?:talks|negotiations)`],
    down: [String.raw`(?:endless|forever|foreign) wars?`, String.raw`(?:foreign |military )?interventions?`, String.raw`regime change`],
    pro: [String.raw`\bbring\w{0,3}\b${GAP}\b(?:our )?troops home\b`],
    problems: [String.raw`(?:endless|forever) wars?`],
    outcome: String.raw`(?:endless|forever) wars?|another war in the middle east` },
  america_first: { label: "America First", pos: "Put U.S. interests first and avoid foreign entanglements",
    terms: String.raw`america first|foreign entanglements|globalis\w+|sovereignty`,
    up: [String.raw`(?:an )?america first(?: agenda| policies| approach)?`, String.raw`(?:american|u\.?s\.?|national) sovereignty`, String.raw`(?:american|our own) interests first`],
    pro: [String.raw`\bput\w{0,4}\b${GAP}\b(?:america|americans|our country|our own citizens) first\b`],
    down: [String.raw`(?:foreign )?entanglements`, String.raw`globalis[mt]s?`],
    problems: [String.raw`globalis[mt]s?`, String.raw`foreign entanglements`] },
  america_first_fp: { label: "America First Foreign Aid & Commitments", pos: "Cut, condition or wind down U.S. foreign aid and open-ended commitments abroad",
    terms: String.raw`foreign aid|USAID|aid packages?|blank checks?|commitments abroad`,
    down: [String.raw`(?:wasteful |unconditional )?foreign aid`, String.raw`USAID`, String.raw`blank checks? (?:to|for) (?:ukraine|foreign)`, String.raw`open-ended (?:commitments|aid)`],
    pro: [String.raw`\bno more blank checks\b`, String.raw`\bcondition\w{0,3}\b${GAP}\b(?:foreign )?aid\b`],
    up: [String.raw`(?:accountability|oversight) (?:for|of|on) (?:foreign )?aid`],
    upCon: [String.raw`(?:foreign aid|USAID|humanitarian aid|global health programs)`],
    downCon: [String.raw`(?:the )?(?:closure|dismantling) of USAID`],
    protects: [String.raw`USAID`, String.raw`(?:foreign|humanitarian) aid`] },
  // Parent / grouping key (vocab v2): stances that need a direction go on the
  // directional child keys in DIRECTIONAL_ISSUE_KEYS below.
  israel_support: { label: "Support for Israel", grouping: true, children: ["israel_military_aid"], pos: "Keep backing Israel with U.S. security aid, weapons and sanctions on its adversaries",
    terms: String.raw`israel|iron dome|hamas|hezbollah|gaza|jewish state`,
    // phase9-v1: a bare "Israel" is the object only when nothing puts it in a
    // place phrase ("secure peace in Israel and Palestine" is not backing Israel).
    up: [String.raw`(?:our (?:ally|alliance) )?(?<!\b(?:in|between|across|throughout|of|from|on|and|to|for)\s)israel(?:'?s right to defend itself)?(?!\s+and\s+(?:palestin|gaza))`, String.raw`(?:the )?iron dome`, String.raw`(?:security )?aid (?:to|for) israel`, String.raw`(?:the )?(?:u\.?s\.?-israel|israel) (?:alliance|relationship|partnership)`],
    pro: [String.raw`\bstand\w{0,3} (?:with|by)\b${GAP}\bisrael\b`],
    down: [String.raw`hamas`, String.raw`hezbollah`, String.raw`(?:the )?BDS(?: movement)?`, String.raw`antisemitism`],
    downCon: [String.raw`(?:military |offensive |security )?(?:aid|weapons(?: sales)?|arms(?: sales)?) (?:to|for) (?:israel|the netanyahu government|the israeli government)`],
    con: [String.raw`\b(?:arms|weapons) embargo on israel\b`, String.raw`\bcondition\w{0,3}\b${GAP}\baid to israel\b`],
    protects: [String.raw`(?:military |security )?aid to israel`] },
  // COUNTRY KEYS — the register names a subject, not a proposition ("What the
  // United States does about Iran"), and no side is ever read on them. They are
  // scored for mentions only: no explicit or implied direction, so a page that
  // talks about Iran can never produce a "supports / opposes Iran" item.
  iran_policy: { label: "Iran", noPole: true, grouping: true, children: ["iran_hostilities"], pos: "What the United States does about Iran (no pole)",
    terms: String.raw`iran(?:ian)?|tehran|ayatollah|IRGC|JCPOA` },
  ukraine_policy: { label: "Ukraine", noPole: true, grouping: true, children: ["ukraine_aid"], pos: "What the United States does about Ukraine (no pole)",
    terms: String.raw`ukrain\w+|kyiv|zelensky` },
  yemen_policy: { label: "Yemen", noPole: true, pos: "What the United States does about Yemen (no pole)",
    terms: String.raw`yemen\w*|houthis?` },
  venezuela_policy: { label: "Venezuela", noPole: true, pos: "What the United States does about Venezuela (no pole)",
    terms: String.raw`venezuela\w*|maduro|caracas` },
  veterans: { label: "Take Care of Veterans", pos: "Deliver better healthcare, benefits and support for those who served",
    terms: String.raw`veterans?|VA|those who served|service members`,
    up: [String.raw`(?:our )?veterans(?:'? (?:health ?care|benefits|services))?`, String.raw`(?:the )?VA(?: health ?care| benefits)?`, String.raw`(?:those|the men and women) who (?:served|serve)`, String.raw`(?:the )?PACT act`, String.raw`military families`],
    pro: [String.raw`\b(?:keep\w{0,3} (?:our|the) promise|take care of)\b${GAP}\b(?:our )?veterans\b`],
    down: [String.raw`veteran (?:homelessness|suicide)`, String.raw`(?:the )?VA backlogs?`, String.raw`cuts to (?:the )?VA`],
    downCon: [String.raw`(?:the )?VA (?:workforce|staff|budget)`],
    problems: [String.raw`veteran (?:homelessness|suicides?)`, String.raw`(?:the )?VA backlogs?`, String.raw`(?:wait times|delays) at the VA`],
    protects: [String.raw`(?:veterans'? )?benefits`, String.raw`(?:the )?VA`] },

  // ── Tech ──
  tech_innovation: { label: "Innovation & Light Rules", pos: "Let American tech and AI innovate with minimal red tape",
    terms: String.raw`innovation|artificial intelligence|\bAI\b|tech(?:nology)? (?:industry|sector|companies)`,
    up: [String.raw`(?:american )?(?:innovation|AI leadership|tech leadership)`, String.raw`(?:american |u\.?s\.? )?(?:dominance|leadership) in (?:AI|artificial intelligence|tech)`],
    down: [String.raw`(?:burdensome |heavy-handed )?(?:AI|tech) (?:regulations|rules)`, String.raw`(?:a )?patchwork of (?:state )?(?:AI )?(?:laws|regulations)`],
    pro: [String.raw`\b(?:win\w{0,4}|lead\w{0,3})\b${GAP}\b(?:the )?(?:AI|tech) race\b`],
    upCon: [String.raw`(?:strict |strong )?(?:AI|tech) (?:regulations|safety rules)`] },
  crypto_cbdc: { label: "Cryptocurrency Rules & Digital Dollar", pos: "Create clear rules for digital assets while protecting consumers and financial privacy",
    terms: String.raw`crypto(?:currency|currencies)?|bitcoin|digital assets?|stablecoins?|CBDC|central bank digital currency|digital dollar`,
    up: [String.raw`(?:clear )?(?:crypto|digital asset|stablecoin) (?:rules|regulation|framework|legislation)`, String.raw`(?:bitcoin|crypto|digital assets?)(?: innovation| industry)?`, String.raw`(?:the )?(?:GENIUS|CLARITY) act`],
    down: [String.raw`(?:a )?(?:CBDC|central bank digital currency|digital dollar)`],
    // phase8-v3: fraud counts here only when it is crypto fraud (not "fraud in government programs").
    problems: [String.raw`(?:a )?(?:CBDC|central bank digital currency)`, String.raw`(?:crypto(?:currency)?|digital asset|bitcoin|stablecoin) (?:fraud|scams?)`] },
  tech_balance: { label: "Smart Tech Guardrails", pos: "Let tech innovate but require data-privacy, online-safety and age-verification rules",
    terms: String.raw`online safety|kids online|age verification|social media|data privacy`,
    up: [String.raw`(?:kids'? |children'?s )?online safety`, String.raw`age verification`, String.raw`(?:the )?kids online safety act`, String.raw`(?:AI|tech) (?:guardrails|safety)`],
    pro: [String.raw`\bprotect\w{0,3}\b${GAP}\b(?:kids|children|teens|minors)\b[^.!?]{0,20}\b(?:online|on social media|from (?:social media|big tech|AI))\b`],
    problems: [String.raw`(?:social media|online) (?:harms|addiction|exploitation)`, String.raw`(?:AI )?deepfakes`] },
  datacenter_growth: { label: "Data Centers & AI Growth", pos: "Welcome data-center and AI investment for the jobs, tax base and competitiveness it brings",
    terms: String.raw`data cent(?:er|re)s?|AI (?:investment|infrastructure)|hyperscale`,
    up: [String.raw`data cent(?:er|re)s?(?: investment| development| projects?)?`, String.raw`AI (?:investment|infrastructure)`],
    downCon: [String.raw`(?:new )?data cent(?:er|re)s?(?: projects?)?`],
    con: [String.raw`\b(?:moratorium|pause) on (?:new )?data cent(?:er|re)s?\b`] },
  datacenter_water: { label: "Data Centers & Water", pos: "Require data centers to prove they won’t drain scarce water",
    terms: String.raw`data cent(?:er|re)s?[^.!?]{0,40}water|water[^.!?]{0,40}data cent(?:er|re)s?|closed-loop cooling`,
    pro: [String.raw`\b(?:requir\w{0,3}|mak\w{0,3}|ensur\w{0,3}|protect\w{0,3})\b[^.!?]{0,60}\bdata cent(?:er|re)s?\b[^.!?]{0,60}\bwater\b`, String.raw`\bdata cent(?:er|re)s?\b[^.!?]{0,60}\b(?:closed-loop cooling|water (?:use|limits|reporting|disclosure))\b`, String.raw`\bprotect\w{0,3}\b${GAP}\bwater\b[^.!?]{0,40}\bdata cent(?:er|re)s?\b`],
    problems: [String.raw`data cent(?:er|re)s? (?:draining|guzzling|using up) (?:our )?water`] },
  datacenter_power: { label: "Data Centers, Power & Ratepayers", pos: "Make data centers bring their own clean power and pay their own way",
    terms: String.raw`data cent(?:er|re)s?[^.!?]{0,60}(?:power|electric\w*|utility|ratepayers?|grid)|ratepayers?`,
    pro: [String.raw`\bdata cent(?:er|re)s?\b[^.!?]{0,40}\b(?:pay (?:their|its) (?:own way|fair share)|bring (?:their|its) own (?:clean )?power)\b`, String.raw`\bprotect\w{0,3}\b${GAP}\b(?:ratepayers|families'? (?:utility|electric) bills)\b[^.!?]{0,40}\bdata cent(?:er|re)s?\b`, String.raw`\b(?:make|ensure)\b[^.!?]{0,30}\bdata cent(?:er|re)s?\b[^.!?]{0,40}\b(?:pay|cover)\b`],
    problems: [String.raw`data cent(?:er|re)s? (?:raising|driving up|jacking up) (?:utility|electric|power) (?:bills|rates)`] },
  privacy_rights: { label: "Privacy & Big-Tech Accountability", pos: "Protect personal data and hold Big Tech accountable",
    terms: String.raw`privacy|personal data|big tech|surveillance|data brokers`,
    up: [String.raw`(?:(?:your|our|americans'?|consumer|online|data|personal) )?privacy(?: rights| protections)?`, String.raw`(?:your |our )?personal data`],
    pro: [String.raw`\bhold\w{0,3}\b${GAP}\bbig tech\b[^.!?]{0,20}\baccountable\b`],
    down: [String.raw`(?:warrantless |mass |government )?surveillance`, String.raw`data brokers?`, String.raw`(?:the )?(?:sale|selling) of (?:your |our )?(?:personal )?data`],
    problems: [String.raw`(?:warrantless |mass )?surveillance`, String.raw`data brokers?`, String.raw`big tech'?s? (?:abuses|data grabs)`] },

  // ── Elections & democracy ──
  election_security: { label: "Election Security & Ballot Safeguards", pos: "Verify eligibility and secure how ballots are handled, tracked and audited",
    terms: String.raw`election security|ballot (?:security|tracking|chain of custody)|voter rolls|citizenship verification|noncitizen voting`,
    up: [String.raw`(?:election|ballot) security`, String.raw`(?:clean|accurate) voter rolls`, String.raw`(?:proof of )?citizenship (?:verification|requirements)`, String.raw`(?:the )?SAVE act`, String.raw`(?:post-election|election|ballot|risk-limiting) audits`], // phase8-v3: product audits are not election audits
    down: [String.raw`(?:non-?citizen|illegal) voting`, String.raw`ballot harvesting`],
    problems: [String.raw`(?:non-?citizen|illegal) voting`, String.raw`ballot harvesting`, String.raw`voter fraud`] },
  election_integrity: { label: "Election Integrity", pos: "Secure elections with voter ID and audits",
    terms: String.raw`election integrity|voter fraud|audits|voter ID|secure elections`,
    up: [String.raw`election integrity`, String.raw`(?:safe and )?secure elections`, String.raw`(?:post-election|election|ballot|risk-limiting) audits`], // phase8-v3: product audits are not election audits
    down: [String.raw`(?:voter |election )fraud`],
    problems: [String.raw`(?:voter |election )fraud`],
    pro: [String.raw`\bmake it easy to vote and hard to cheat\b`] },
  voter_id: { label: "Voter ID & Election Integrity", pos: "Require photo ID to vote and tighten safeguards against voter fraud",
    terms: String.raw`voter ID|photo ID|identification to vote`,
    up: [String.raw`(?:photo |voter )ID(?: laws| requirements)?`],
    pro: [String.raw`\brequir\w{0,3}\b${GAP}\b(?:a )?(?:photo |voter )?ID to vote\b`],
    downCon: [String.raw`(?:strict )?(?:photo |voter )ID(?: laws| requirements)?`],
    con: [String.raw`\bvoter ID laws? (?:are|is) (?:voter suppression|discriminatory)\b`] },
  democracy_balance: { label: "Secure & Accessible Voting", pos: "Require voter ID but keep early voting and mail ballots widely available",
    terms: String.raw`voter ID|early voting|mail(?:-in)? ballots|accessible`,
    pro: [String.raw`\b(?:voter|photo) ID\b[^.!?]{0,80}\b(?:early voting|mail(?:-in)? (?:voting|ballots)|absentee)\b`, String.raw`\b(?:early voting|mail(?:-in)? (?:voting|ballots))\b[^.!?]{0,80}\b(?:voter|photo) ID\b`, String.raw`\b(?:secure|safe) and accessible\b[^.!?]{0,20}\b(?:elections|voting)\b`] },
  voting_access: { label: "Expand Voting Access", pos: "Protect and expand access to the ballot box",
    terms: String.raw`voting rights|right to vote|ballot access|voter suppression|early voting|mail(?:-in)? voting|John Lewis`,
    up: [String.raw`(?:the )?(?:right to vote|voting rights|freedom to vote)`, String.raw`(?:access to the )?ballot(?: box| access)`, String.raw`(?:early|mail(?:-in)?|absentee) voting`, String.raw`(?:the )?(?:john lewis )?voting rights (?:advancement )?act`, String.raw`(?:automatic|same-day) (?:voter )?registration`],
    down: [String.raw`voter suppression`, String.raw`(?:partisan )?gerrymander\w*`, String.raw`(?:voter )?purges`],
    downCon: [String.raw`(?:mail(?:-in)?|early) voting`, String.raw`drop boxes`],
    problems: [String.raw`voter suppression`, String.raw`gerrymander\w*`],
    protects: [String.raw`(?:the )?voting rights act`, String.raw`(?:mail(?:-in)?|early) voting`] },
  term_limits: { label: "Term Limits for Congress", pos: "Set term limits so Congress gets fresh faces instead of career politicians",
    terms: String.raw`term limits|career politicians`,
    up: [String.raw`(?:congressional )?term limits(?: for congress)?`],
    pro: [String.raw`\b(?:implement|institut|enact|impos)\w{0,3}\b${GAP}\bterm limits\b`],
    down: [String.raw`career politicians`],
    downCon: [String.raw`term limits`],
    problems: [String.raw`career politicians`] },
  gov_transparency: { label: "Transparency & Anti-Corruption", pos: "Force more disclosure, ban member stock trading and toughen ethics rules",
    terms: String.raw`transparency|corruption|ethics|disclos\w+|accountability in government|right to know`,
    pro: [String.raw`\b(?:americans|voters|the public|people) (?:have|deserve) (?:a|the) right to know\b`, String.raw`\bensur\w{0,3}\b${GAP}\btransparency\b`],
    up: [String.raw`(?:government |radical |full )?transparency`, String.raw`(?:tougher |stronger )?ethics (?:rules|laws|reforms?)`, String.raw`(?:public |financial )?disclosure`, String.raw`(?:open records|public records|FOIA)`],
    down: [String.raw`(?:public |political |government )?corruption`, String.raw`(?:the )?swamp`, String.raw`self-dealing`, String.raw`conflicts of interest`],
    problems: [String.raw`(?:public |political |government )?corruption`, String.raw`self-dealing`, String.raw`(?:the )?swamp`] },
  campaign_finance: { label: "Get Money Out of Politics", pos: "Limit big money and super-PAC influence over our elections",
    terms: String.raw`citizens united|super ?PACs?|dark money|big money|campaign finance|corporate PAC`,
    pro: [String.raw`\b(?:overturn\w{0,3}|revers\w{0,3}|end\w{0,3})\b${GAP}\bcitizens united\b`, String.raw`\bget\w{0,3}\b${GAP}\b(?:big )?money out of politics\b`, String.raw`\b(?:no|reject\w{0,3}|refus\w{0,3}) corporate PAC money\b`],
    down: [String.raw`(?:dark|big|corporate) money(?: in politics)?`, String.raw`super ?PACs?`, String.raw`(?:the )?influence of (?:big money|lobbyists|special interests)`],
    up: [String.raw`campaign finance reform`, String.raw`(?:small-dollar|public) (?:donations|financing)`],
    problems: [String.raw`dark money`, String.raw`(?:big|corporate) money`, String.raw`super ?PACs?`],
    outcome: String.raw`(?:bought|owned) by (?:special interests|corporations|billionaires|donors)` },
  audit_spending: { label: "Audit Spending & the Fed", pos: "Audit federal agencies and the Federal Reserve and root out wasteful spending",
    terms: String.raw`audit(?: the fed)?|federal reserve|the fed|pentagon audit|inspectors? general`,
    pro: [String.raw`\baudit\w{0,3}\b${GAP}\b(?:the )?(?:fed|federal reserve|pentagon|federal agencies|every agency|spending)\b`],
    up: [String.raw`(?:inspectors? general|independent audits|(?:the )?GAO)`],
    problems: [String.raw`(?:failed|unaccounted) (?:pentagon )?audits`, String.raw`unaccounted(?:-for)? (?:spending|funds|dollars)`] },
  // oppose-gt-vocab (2026-11-28): mention terms only, from db/oppose-ground-truth-2026-11.json; the side lists are unchanged.
  cut_spending: { label: "Cut Federal Spending & Waste", pos: "Slash federal spending by cutting waste and shrinking government",
    terms: String.raw`(?:federal |government |reckless )?spending|size of government|big government|omnibus|rescissions? (?:bills?|packages?|act|requests?)|pocket rescissions?`,
    down: [String.raw`(?:federal |government |wasteful |reckless |out-of-control |discretionary )?spending`, String.raw`(?:the )?size of (?:the federal )?government`, String.raw`big government`, String.raw`(?:bloated )?(?:federal )?bureaucracy`, String.raw`(?:the )?omnibus`],
    pro: [String.raw`\bshrink\w{0,3}\b${GAP}\b(?:the )?(?:federal )?government\b`],
    upCon: [String.raw`(?:federal )?spending (?:on|for)`],
    // oppose-gt-rules (2026-11-28): opposing / blocking a rescissions bill is
    // against the spending cut it makes.
    downCon: [String.raw`(?:this |that |the |these |any )?rescissions? (?:bills?|packages?|act|requests?)`, String.raw`(?:this |that |the |any |an? )?(?:illegal |unlawful )?pocket rescissions?`],
    con: [String.raw`\bvot\w{0,3} for\b${GAP}\b(?:the )?omnibus\b`],
    // oppose-gt-expansion (2026-11-28): opposing spending cuts is the oppose side
    // (a frame, so "oppose … spending" in the support list no longer wins).
    // oppose-gt-wave2 (2026-11-28): a negative verdict on a named rescissions
    // package ("They know this rescissions package is bad, bad news"); "know"
    // is factive, so the verdict is the speaker's and the frame opens on it.
    frameOppose: [String.raw`\b(?:(?:they|we|Republicans|everyone|[A-Z][\w'’-]+) (?:all )?know (?:that )?)?(?:this|the|that) (?:partisan )?rescissions? (?:bill|package) is (?:bad(?:, bad)? news|a disaster|devastating|reckless|cruel|dangerous|a mistake)\b`, String.raw`\b(?:oppos(?:e|es|ed|ing)|reject\w{0,3}|fight(?:s|ing)? (?:back )?against|fought (?:back )?against|vot(?:e|es|ed|ing) against|stand(?:s|ing)? against|block\w{0,3}|stop(?:s|ped|ping)?)\s+(?:these |those |the |this |any |such )?(?:(?:devastating|draconian|cruel|reckless|harmful|deep|drastic|proposed|partisan) ){0,2}(?:federal |budget )?spending cuts\b`],
    // oppose-gt-wave2 (2026-11-28): an oppose verb on "this / the package" reads
    // oppose only within LINKED_WINDOW of a sentence naming a rescissions package
    // ("… fiercely oppose this package").
    linkedCon: [String.raw`\b(?:oppos(?:e|es|ed|ing)|reject\w{0,3}|vot(?:e|es|ed|ing) against|defeat\w{0,3})\b${GAP}\b(?:this|the|that) (?:partisan )?package\b`],
    linkedObj: [String.raw`\b(?:partisan )?rescissions? (?:bills?|packages?|act|requests?)\b`, String.raw`\bpocket rescissions?\b`],
    problems: [String.raw`(?:reckless|runaway|out-of-control|wasteful) spending`, String.raw`(?:bloated )?bureaucracy`],
    outcome: String.raw`(?:spending|government) (?:is )?out of control|(?:reckless|runaway) spending` },
  stock_trading_ban: { label: "Ban Congressional Stock Trading", pos: "Ban members of Congress from trading individual stocks while in office",
    terms: String.raw`stock trading|trading (?:individual )?stocks|congressional stock|insider trading`,
    pro: [String.raw`\bban\w{0,4}\b${GAP}\b(?:members of )?(?:congress(?:ional)?|lawmakers|legislators|members)\b[^.!?]{0,30}\b(?:stock trading|trading (?:individual )?stocks)\b`, String.raw`\bban\w{0,4}\b${GAP}\b(?:congressional |member )?stock trading\b`, String.raw`\bstock trading ban\b`],
    down: [String.raw`(?:congressional )?insider trading`],
    problems: [String.raw`(?:congressional )?insider trading`] },
  scotus_reform: { label: "Supreme Court Reform", pos: "Set an ethics code and term limits for Supreme Court justices",
    terms: String.raw`supreme court|justices|court (?:reform|expansion|packing)`,
    up: [String.raw`(?:a )?(?:binding |enforceable )?(?:ethics code|code of ethics) for (?:the )?(?:supreme court|justices)`, String.raw`(?:supreme court |court )?(?:term limits|reform)(?: for (?:the )?(?:supreme court|justices))?`],
    pro: [String.raw`\b(?:implement|institut|enact|impos)\w{0,3}\b${GAP}\b(?:term limits|(?:a )?(?:binding |enforceable )?(?:ethics code|code of (?:ethics|conduct)))\b[^.!?]{0,60}?\b(?:u\.s\.\s+)?(?:supreme court|justices)\b`, String.raw`\bterm limits for (?:supreme court )?justices\b`, String.raw`\bsupreme court (?:ethics|term limits|reform)\b`],
    downCon: [String.raw`court[- ]packing`, String.raw`(?:any )?(?:supreme court|court) (?:reform|expansion)`],
    problems: [String.raw`(?:supreme court |judicial )?(?:corruption|ethics scandals)`] },
  reform_balance: { label: "Practical Government Reform", pos: "Make government work better through common-sense efficiency, ethics and accountability",
    terms: String.raw`government (?:that|which) works|common[- ]sense reform|good government|efficiency`,
    pro: [String.raw`\bmak\w{0,3}\b${GAP}\bgovernment work (?:better|for)\b`, String.raw`\bcommon[- ]sense (?:government )?reforms?\b`, String.raw`\bgood government\b`] },
  // The accountability stances pass (Nov 2026): three keys added to the register.
  public_health_vs_chemical_liability: { label: "Public Health vs. Chemical Company Liability", pos: "Keep chemical and pesticide makers answerable in court for health harm, including state failure-to-warn suits",
    terms: String.raw`chemical (?:company|companies|makers?|manufacturers?) liability|failure[- ]to[- ]warn|glyphosate|roundup lawsuits?|passive receivers?|pesticide (?:makers?|liability|labels?)`,
    up: [String.raw`(?:the )?right to sue (?:chemical|pesticide) (?:companies|makers|manufacturers)`, String.raw`(?:chemical|pesticide) (?:company |maker |manufacturer )?liability`, String.raw`failure[- ]to[- ]warn (?:suits|lawsuits|claims)`],
    downCon: [String.raw`(?:roundup|glyphosate|failure[- ]to[- ]warn) (?:lawsuits|suits|claims)`, String.raw`passive receiver liability`] },
  pesticide_rules: { label: "Pesticide Review & Safety Rules", pos: "Keep strong federal review of pesticides and keep makers answerable in court for the harm they cause",
    terms: String.raw`pesticide (?:review|registration|labels?|labeling|safety|rules?|regulation|preemption)|registration review|\bfifra\b|federal insecticide`,
    up: [String.raw`(?:strong |stricter |timely )?pesticide (?:review|safety rules|regulation)`, String.raw`(?:the )?(?:federal )?pesticide registration review`],
    downCon: [String.raw`(?:the )?pesticide (?:review|registration review) (?:deadline|process)`] },
  epstein_files_transparency: { label: "Epstein Files Transparency", pos: "Release the federal government’s Epstein files in full and on the deadline the law sets",
    terms: String.raw`epstein (?:files|documents|records)|epstein files transparency act`,
    up: [String.raw`(?:the )?(?:full )?release of (?:all )?(?:the )?epstein (?:files|documents|records)`, String.raw`(?:the )?epstein files transparency act`],
    pro: [String.raw`\brelease\w{0,3}\b${GAP}\bepstein (?:files|documents|records)\b`],
    downCon: [String.raw`(?:the )?release of (?:the )?epstein (?:files|documents|records)`],
    con: [String.raw`\bmove on from (?:the )?epstein (?:files|documents|records)\b`] },
  no_new_wars: { label: "No New Wars", pos: "Pledge that the United States will start no new wars",
    terms: String.raw`no new wars|start(?:ing)? (?:a |any )?(?:new )?wars?|stop wars`,
    pro: [String.raw`\bno new wars\b`, String.raw`\bnot (?:going to )?start (?:a |any )?(?:new )?wars?\b`, String.raw`\bstop(?:ping)? wars\b`],
    down: [String.raw`new wars?`] },
  // The family & economic fairness keys pass (Nov 2026): two keys added to the
  // register, no position seeded. Terms are kept narrow so the neighbouring keys'
  // reads (tax_middle_class, edu_college_cost) do not move.
  // oppose-gt-vocab (2026-11-28): mention terms only, from db/oppose-ground-truth-2026-11.json; the side lists are unchanged.
  wealth_inequality_tax_fairness: { label: "Wealth Inequality & Tax Fairness", pos: "Make the wealthiest households and largest corporations pay a fairer share of taxes",
    terms: String.raw`(?:new )?tax on wealth|billionaire(?:s['’]?)? minimum (?:income )?tax|minimum income tax on [“"]?billionaires|tax(?:es|ing)? (?:on )?unrealized (?:capital |asset )?gains|corporate taxes|corporate (?:income )?(?:tax )?rate|(?:corporate|business(?:es)?|incorporated businesses)\b[^.!?;]{0,40}?\b(?:21|28) (?:percent|%)|tax (?:American |America['’]s )?job creators|wealth inequality|tax fairness|wealth tax|billionaire(?:s'?)? (?:minimum )?tax|corporate (?:income )?tax (?:rates?|increases?|hikes?)|(?:from )?21 (?:percent|%) to 28 (?:percent|%)`,
    up: [String.raw`(?:a )?wealth tax`, String.raw`(?:a )?billionaire(?:s'?)? (?:minimum )?tax`, String.raw`tax fairness`],
    pro: [String.raw`\b(?:enact|impos|implement|pass)\w{0,3}\b${GAP}\b(?:a |an )?(?:annual )?wealth tax\b`],
    down: [String.raw`wealth inequality`],
    // oppose-gt-expansion (2026-11-28): keeping / protecting the 21% corporate rate.
    upCon: [String.raw`(?:the |our )?21(?: percent|%) corporate (?:income )?(?:tax )?rate`, String.raw`(?:the )?corporate (?:income )?(?:tax )?rate at 21(?: percent|%)`],
    downCon: [String.raw`(?:a )?wealth tax`, String.raw`(?:any |an? |the )?(?:increases?|hikes?) (?:in|to|of) (?:the )?corporate (?:income )?tax rate`, String.raw`(?:any |an? |the )?corporate (?:income )?tax (?:rate )?(?:increases?|hikes?)`, String.raw`(?:rais|increas|hik)(?:e|es|ed|ing) (?:the )?corporate (?:income )?tax rate`],
    // oppose-gt-rules (2026-11-28): "these tax increases … are dead on arrival" /
    // "stop the … tax hike" reads oppose when a sentence within LINKED_WINDOW
    // names a corporate tax rate increase (see LINKED OPPOSE).
    linkedCon: [String.raw`\b(?:this|that|these|those) (?:proposed )?tax (?:increases?|hikes?)\b[^.!?;]{0,40}?\bdead on arrival\b`, String.raw`\b(?:stop|block|oppos(?:e|es|ed|ing)|reject\w{0,3}|defeat\w{0,3})\b${GAP}\b(?:the|this|these|that) (?:[$\w.-]+ ){0,3}?tax (?:increases?|hikes?)\b`],
    // oppose-gt-attribution (2026-11-28): stopping the "$7 trillion Biden-Harris
    // tax hike" (the administration's corporate / top-rate package) reads oppose
    // on its own. Needs the dollar figure AND the named proposal, so a generic
    // "stop the tax hike" or a TCJA-expiry "tax hike on families" does not.
    con: [String.raw`\b(?:stop|block|oppos(?:e|es|ed|ing)|reject\w{0,3}|defeat\w{0,3}|fight(?:s|ing)? against|vot(?:e|ed|ing) against)\b${GAP}\b(?:the |this |that )?(?:unprecedented |massive |proposed )?\$\d+(?:\.\d+)? trillion (?:Biden|Harris|Biden-Harris|Harris-Biden|Biden administration['’]s|Harris administration['’]s)(?:['’]s)? tax (?:hikes?|increases?)\b`],
    linkedObj: [String.raw`\b(?:increas|rais|hik)(?:e|es|ed|ing) (?:the )?corporate (?:income )?tax rate\b`, String.raw`\bcorporate (?:income )?tax (?:rate )?(?:increases?|hikes?)\b`, String.raw`\b21 (?:percent|%) to 28 (?:percent|%)`],
    // oppose-gt-wave2 (2026-11-28): criticism of a named tax on wealth or on
    // job creators, in the speaker's own words: "his attempt to tax unrealized
    // capital gains, even though it would hurt taxpayers and the economy", "The
    // Left's plan to tax American job creators … into oblivion". Frames, so the
    // plan's author is what is opposed, not the actor.
    frameOppose: [String.raw`\b(?:(?:[A-Z][\w'’.-]+ ){1,3}(?:continues|keeps|renews) (?:his|her|their|its) )?(?:attempts?|efforts?|plans?|push|proposals?) to tax (?:unrealized (?:capital |asset )?gains|wealth)\b(?=[^.!?;]{0,40}?\b(?:would|will) (?:hurt|harm|damage|kill|crush)\b)`, String.raw`\b(?:[\w'’-]+['’]s )?(?:plans?|schemes?|agenda|push|proposals?) to tax (?:American |America['’]s )?job creators\b[^.!?;]{0,60}?\binto oblivion\b`],
    problems: [String.raw`wealth inequality`] },
  student_debt_college_access: { label: "Student Debt & College Access", pos: "Relieve student debt and widen access to college for students who could not otherwise attend",
    terms: String.raw`student (?:debt|loan) (?:relief|forgiveness|cancellation)|college access`,
    up: [String.raw`student (?:debt|loan) (?:relief|forgiveness|cancellation)`, String.raw`college access`],
    downCon: [String.raw`student (?:debt|loan) (?:relief|forgiveness|cancellation)`] },
  // The civic rules & safety net keys pass (Nov 2026): five keys added to the
  // register, no position seeded. Terms are kept narrow so the neighbouring keys'
  // reads (voting_access, deportations, cut_spending, audit_spending,
  // checks_balances) do not move.
  redistricting_gerrymandering: { label: "Redistricting & Gerrymandering", pos: "Draw congressional and legislative maps through independent, nonpartisan processes instead of partisan gerrymanders",
    terms: String.raw`gerrymander\w*|independent redistricting|redistricting commissions?|mid-decade redistricting|nonpartisan redistricting`,
    up: [String.raw`(?:an? )?independent redistricting(?: commissions?)?`, String.raw`nonpartisan redistricting(?: commissions?)?`],
    down: [String.raw`(?:partisan |racial )?gerrymander\w*`],
    downCon: [String.raw`(?:an? )?independent redistricting commissions?`],
    problems: [String.raw`(?:partisan |racial )?gerrymander\w*`] },
  birthright_citizenship: { label: "Birthright Citizenship", pos: "Keep automatic citizenship for every child born on U.S. soil, as the Fourteenth Amendment has long been read",
    terms: String.raw`birthright citizenship|citizenship clause`,
    up: [String.raw`(?:the )?birthright citizenship`, String.raw`(?:the )?(?:fourteenth amendment'?s? )?citizenship clause`],
    downCon: [String.raw`(?:the )?birthright citizenship`],
    // polarity-v1: defeating / rejecting an effort to end it defends it; backing
    // the order or "birthright citizenship reform" is for ending it.
    frameSupport: [
      String.raw`\b${AGAINST_V}\b${FGAP}\b${EFFORT_N}\b${BY_ACTOR}${REL_CLAUSE}${FGAP}\b${RESTRICT_V}\b${FGAP}${BIRTHRIGHT}`,
      String.raw`\bunconstitutional\b[^.!?;]{0,60}?\b(?:orders?|attempts?|efforts?|attacks?|plans?)\b[^.!?;]{0,40}?${BIRTHRIGHT}`,
      String.raw`${BIRTHRIGHT}\b[^.!?;]{0,40}?\b(?:is|remains) (?:the law of the land|settled law|guaranteed|enshrined|a constitutional right)`,
    ],
    frameOppose: [
      String.raw`\b(?:${BEHIND_V}|defend\w{0,3}|fil(?:e|es|ed|ing)\b[^.!?;]{0,40}?\bin support of)\b${FGAP}\b(?:(?:president |president trump['’]s |trump['’]s )?birthright citizenship (?:executive )?order|executive order (?:on|ending|to end|restricting|limiting) birthright citizenship|(?:the )?birthright citizenship act)`,
      String.raw`\b${BEHIND_V}\b${FGAP}\b${RESTRICT_V}\b${FGAP}${BIRTHRIGHT}`,
      String.raw`\bbirthright citizenship reform\b`,
      String.raw`${BIRTHRIGHT}\b[^.!?;]{0,20}?\bonly (?:to|for)\b`,
      String.raw`\b(?:restor\w{0,3}|limit\w{0,3}|narrow\w{0,3})\b[^.!?;]{0,20}?\bthe scope of birthright citizenship\b`,
      String.raw`\brestor\w{0,3}\b[^.!?;]{0,40}?\b(?:fourteenth|14th) amendment\b[^.!?;]{0,30}?\boriginal (?:intent|meaning|understanding)`,
    ] },
  // oppose-gt-vocab (2026-11-28): mention terms only, from db/oppose-ground-truth-2026-11.json; the side lists are unchanged.
  safety_net_work_requirements: { label: "Medicaid & SNAP Work Requirements", pos: "Require adults who are able to work to work, train or volunteer to keep Medicaid or SNAP benefits",
    terms: String.raw`work requirements?|(?:snap|medicaid|food stamps?)\b[^.!?;]{0,40}?\brequired to work|required to work\b[^.!?;]{0,40}?\b(?:snap|medicaid|food stamps?|food assistance|benefits|coverage)|(?:snap|medicaid|food assistance)\b[^.!?;]{0,60}?\bpaperwork requirements?|paperwork requirements?\b[^.!?;]{0,60}?\b(?:snap|medicaid|food assistance|health care|health insurance|coverage)|(?:medicaid|snap|food stamp) work requirements?|work requirements? (?:for|on|in) (?:medicaid|snap|food stamps)|community engagement requirements?|medicaid (?:paperwork|work reporting) requirements?|paperwork\b[^.!?;]{0,40}?\b(?:health care|health insurance)|(?:health care|health insurance)\b[^.!?;]{0,40}?\bpaperwork`,
    up: [String.raw`(?:medicaid|snap|food stamp) work requirements?`, String.raw`work requirements? (?:for|on|in) (?:medicaid|snap|food stamps)`],
    downCon: [String.raw`(?:medicaid|snap|food stamp) work requirements?`, String.raw`work requirements? (?:for|on|in) (?:medicaid|snap|food stamps)`, String.raw`(?:the |these |this )?(?:medicaid )?work reporting requirements?`, String.raw`(?:these |those |the |any |such )(?:(?:cruel|harsh|punitive|burdensome|onerous|new|proposed) ){1,2}work requirements?`],
    // oppose-gt-rules (2026-11-28): paperwork named as the way coverage is taken
    // away ("kick … off their health insurance by placing a mountain of
    // paperwork", "paperwork designed to take away their health care"). A frame,
    // so the generic BURDEN flip (removing paperwork helps the program) does not
    // turn it around.
    // oppose-gt-attribution (2026-11-28): "the dark heart of the Republican plan
    // to kick … off their health insurance … paperwork" — the speaker condemns
    // the plan; the frame opens on the condemnation, so the plan's author is what
    // is opposed, not the actor of the sentence.
    // oppose-gt-wave2 (2026-11-28): rebutting the rationale for work
    // requirements ("dispel the myth that SNAP discourages work", "a
    // misrepresentation of reality to say that Americans are 'refusing to work'")
    // and work requirements that force people into impossible positions.
    frameOppose: [String.raw`\bdispel\w{0,3} the myth that (?:snap|medicaid|food stamps?)(?: recipients| enrollees| beneficiaries)? discourag\w+ work\b`, String.raw`\b(?:misrepresentation of reality|false narrative|myth)\b[^.!?;]{0,40}?\b(?:refus\w+|unwilling|don['’]t want) to work\b`, String.raw`\bwork requirements?\b[^.!?;]{0,20}?\b(?:will|would) force\b[^.!?;]{0,120}?\bimpossible positions?\b`, String.raw`\b(?:(?:dark )?heart|centerpiece|cornerstone|core) of (?:the |this |their )?(?:[\w'’-]+ ){0,3}?(?:plan|scheme|agenda|bill|law|proposal)s? to kick\b[^.!?;]{0,60}?\boff (?:of )?(?:their |the )?(?:health insurance|health care|health coverage|coverage|medicaid)\b[^.!?;]{0,40}?\bpaperwork\b`, String.raw`\bkick(?:s|ed|ing)?\b[^.!?;]{0,60}?\boff (?:of )?(?:their |the )?(?:health insurance|health care|health coverage|coverage|medicaid)\b[^.!?;]{0,40}?\bpaperwork\b`, String.raw`\b(?:burdensome|unnecessary|mountains? of)\b[^.!?;]{0,40}?\bpaperwork\b[^.!?;]{0,30}?\b(?:designed|meant|intended) to (?:take away|strip)\b[^.!?;]{0,20}?\b(?:health care|health insurance|health coverage|coverage|medicaid)\b`] },
  fed_independence: { label: "Federal Reserve Independence", pos: "Keep the Federal Reserve independent, so presidents cannot fire its governors or dictate interest rates",
    terms: String.raw`(?:fed|federal reserve)(?:'s)? independence|independence of the (?:fed|federal reserve)|independent (?:fed|federal reserve)`,
    up: [String.raw`(?:the )?(?:fed|federal reserve)(?:'s)? independence`, String.raw`(?:the )?independence of the (?:fed|federal reserve)`, String.raw`(?:an )?independent (?:fed|federal reserve)`],
    con: [String.raw`\bfir(?:e|es|ed|ing)\b${GAP}\b(?:the )?(?:fed|federal reserve) (?:chair\w*|governors?)\b`] },
  senate_filibuster: { label: "Senate Filibuster", pos: "Keep the Senate’s 60-vote filibuster rule for passing most legislation",
    terms: String.raw`filibuster|60-vote (?:threshold|rule)|cloture rule`,
    up: [String.raw`(?:the )?(?:senate )?filibuster`, String.raw`(?:the )?60-vote (?:threshold|rule)`],
    downCon: [String.raw`(?:the )?(?:senate )?filibuster`, String.raw`(?:the )?60-vote (?:threshold|rule)`] },
  // The tribal consultation key pass (Nov 2026): one key added to the register,
  // no position seeded. Terms are kept narrow so the neighbouring keys' reads
  // (lands_preserve, lands_local, permitting_reform, states_federal_power) do not move.
  tribal_consultation: { label: "Tribal Consultation & Rights", pos: "Government-to-government consultation, tribal sovereignty, and protection of tribal land, resources, and cultural sites",
    terms: String.raw`tribal consultation|consult(?:ation|ing)? with (?:indian )?tribes|government-to-government (?:consultation|relationship)|tribal sovereignty|tribal (?:lands?|nations?|self-governance)|sacred sites?|tribal historic preservation`,
    up: [String.raw`(?:meaningful )?tribal consultation`, String.raw`(?:the )?government-to-government (?:consultation|relationship)`, String.raw`(?:the )?tribal sovereignty`, String.raw`(?:tribal |native american )?sacred sites?`, String.raw`(?:tribal )?self-governance`],
    downCon: [String.raw`(?:meaningful )?tribal consultation`, String.raw`(?:the )?tribal sovereignty`] },
  // The mine cleanup key pass (Nov 2026): one key added to the register, first
  // mapped on S. 5653 Sec. 2215, no position seeded. Terms are kept to cleanup and
  // mining waste so lands_energy's mining reads do not move.
  mine_cleanup: { label: "Mine Cleanup & Mining Waste", pos: "Clean up abandoned mines and limit mining waste dumped on public land",
    terms: String.raw`abandoned (?:hardrock )?mines?|mine (?:cleanup|clean-up|reclamation)|abandoned mine (?:lands?|reclamation|fund)|mining waste|waste rock|(?:mine )?tailings|mill sites?|good samaritan (?:mine )?(?:cleanup|remediation)`,
    up: [String.raw`(?:abandoned )?mine (?:cleanup|clean-up|reclamation)`, String.raw`(?:cleaning up )?abandoned (?:hardrock )?mines?`, String.raw`(?:the )?abandoned (?:hardrock )?mine fund`],
    downCon: [String.raw`(?:abandoned )?mine (?:cleanup|reclamation)`, String.raw`(?:the )?abandoned (?:hardrock )?mine fund`] },
  // The end-the-Fed key pass (Nov 2026): one key added to the register, beside
  // audit_spending and fed_independence, no position seeded. Terms are kept to
  // abolishing the Fed itself, so auditing it (audit_spending) or who controls it
  // (fed_independence) does not read here, and "end the Fed's independence" is
  // not a call to abolish it.
  end_fed: { label: "End the Federal Reserve", pos: "Abolish the Federal Reserve",
    terms: String.raw`end the fed\b|federal reserve board abolition act|abolish\w{0,3} the (?:fed|federal reserve)\b|(?:fed|federal reserve) (?:did|does|should) not exist`,
    up: [String.raw`(?:the )?federal reserve board abolition act`],
    downCon: [String.raw`(?:the )?federal reserve board abolition act`],
    pro: [String.raw`\b(?:abolish\w{0,3}|end(?:s|ed|ing)?|eliminat\w{0,3}|dismantl\w{0,3})\b${GAP}\bthe (?:fed|federal reserve)\b(?!['’]s| (?:chair|governors?|board of governors|independence)\b)`, String.raw`\bbetter off if the (?:fed|federal reserve) did not exist\b`] },
  // The more keys pass (Dec 2026): 26 keys added to the register, no position
  // seeded. Terms are kept narrow so the neighbouring keys' reads do not move.
  medicare: { label: "Protect Medicare", pos: "Protect Medicare benefits for seniors and people with disabilities from cuts or privatization",
    terms: String.raw`medicare(?! (?:drug )?(?:price )?negotiation)`,
    up: [String.raw`(?:the )?medicare(?: benefits| coverage| program| trust fund)?`],
    downCon: [String.raw`(?:the )?medicare(?: benefits| coverage| program)?`],
    con: [String.raw`\bprivatiz\w{0,3}\b${GAP}\bmedicare\b`, String.raw`\brais\w{0,3}\b${GAP}\bmedicare (?:eligibility )?age\b`] },
  medicaid: { label: "Protect Medicaid", pos: "Protect and expand Medicaid coverage for low-income families, children, seniors and people with disabilities",
    terms: String.raw`medicaid(?! work requirements?)|children['’]s health insurance program`,
    up: [String.raw`(?:the )?medicaid(?: expansion| coverage| funding| program)?`],
    down: [String.raw`(?:the )?(?:cuts? to medicaid|medicaid cuts)`],
    downCon: [String.raw`(?:the )?medicaid(?: expansion| coverage| funding| program)?(?! (?:work requirements?|cuts?))`] },
  aca_subsidies: { label: "ACA Premium Tax Credits", pos: "Extend the enhanced Affordable Care Act premium tax credits that lower monthly premiums for marketplace plans",
    terms: String.raw`(?:aca|obamacare|affordable care act|marketplace) (?:premium )?(?:subsidies|tax credits?)|premium tax credits?`,
    up: [String.raw`(?:the )?(?:enhanced )?(?:aca|obamacare|affordable care act|marketplace) (?:premium )?(?:subsidies|tax credits)`, String.raw`(?:the )?(?:enhanced )?premium tax credits`],
    downCon: [String.raw`(?:the )?(?:enhanced )?(?:aca|obamacare|affordable care act|marketplace) (?:premium )?(?:subsidies|tax credits)`, String.raw`(?:the )?(?:enhanced )?premium tax credits`],
    pro: [String.raw`\bextend\w{0,3}\b${GAP}\b(?:the )?(?:enhanced )?(?:(?:aca|obamacare|affordable care act|marketplace) (?:premium )?(?:subsidies|tax credits)|premium tax credits)\b`] },
  ivf_access: { label: "IVF & Fertility Care", pos: "Protect access to IVF and other fertility treatment, and help families afford it",
    terms: String.raw`IVF|in vitro fertili[sz]ation|fertility (?:treatments?|care|benefits|coverage)|assisted reproductive technology`,
    up: [String.raw`(?:access to )?(?:IVF|in vitro fertili[sz]ation|fertility (?:treatments?|care|coverage))`, String.raw`(?:the )?right to IVF`],
    downCon: [String.raw`(?:access to )?(?:IVF|in vitro fertili[sz]ation)`] },
  minimum_wage: { label: "Raise the Minimum Wage", pos: "Raise the minimum wage",
    terms: String.raw`minimum wage|living wage|raise the wage act`,
    downCon: [String.raw`(?:the )?(?:federal |state )?minimum wage`, String.raw`(?:the )?raise the wage act`],
    pro: [String.raw`(?<!\b(?:oppos\w{0,3}|against|not|n['’]t)\s(?:\w+\s)?)\b(?:rais\w{0,3}|increas\w{0,3}|hik\w{0,3}|protect\w{0,3}|support\w{0,3}|pass\w{0,3}|fight\w{0,3} for)\b${GAP}\b(?:the )?(?:federal |state |tipped )?minimum wage\b`, String.raw`(?<!\b(?:oppos\w{0,3}|against|not|n['’]t)\s(?:\w+\s)?)\b(?:support\w{0,3}|pass\w{0,3}|fight\w{0,3} for)\b${GAP}\b(?:a living wage|the raise the wage act)\b`],
    con: [String.raw`\b(?:oppos\w{0,3}|against)\b${GAP}\b(?:raising|increasing|a higher|hiking) (?:the )?minimum wage\b`] },
  union_rights: { label: "Union & Bargaining Rights", pos: "Protect workers’ right to form unions and bargain collectively",
    terms: String.raw`labor unions?|union (?:rights|members|workers)|collective bargaining|pro act|right[- ]to[- ]work|right to (?:organize|unionize)`,
    up: [String.raw`(?:workers['’]? )?right to (?:organize|unionize|join a union)`, String.raw`collective bargaining(?: rights)?`, String.raw`(?:the )?pro act`, String.raw`(?:labor )?union rights`, String.raw`labor unions`],
    down: [String.raw`right[- ]to[- ]work(?: laws?)?`],
    upCon: [String.raw`right[- ]to[- ]work(?: laws?)?`],
    downCon: [String.raw`collective bargaining(?: rights)?`, String.raw`(?:the )?pro act`, String.raw`labor unions`] },
  debt_ceiling: { label: "Debt Limit", pos: "Raise or suspend the debt limit so the government can pay the bills it already owes",
    terms: String.raw`debt (?:ceiling|limit)`,
    pro: [String.raw`(?<!\b(?:won['’]?t|will not|refus\w{0,3} to|oppos\w{0,3}|against|not)\s(?:\w+\s){0,2})\b(?:rais\w{0,3}|increas\w{0,3}|suspend\w{0,3}|lift\w{0,3}|extend\w{0,3})\b${GAP}\b(?:the )?debt (?:ceiling|limit)\b`],
    con: [String.raw`\b(?:won['’]?t|will not|refus\w{0,3} to|oppos\w{0,3}|against)\b${GAP}\b(?:rais\w{0,3}|increas\w{0,3}|suspend\w{0,3}|lift\w{0,3})\b${GAP}\b(?:the )?debt (?:ceiling|limit)\b`] },
  ai_regulation: { label: "AI Safety Rules", pos: "Set safety, testing and transparency rules for artificial intelligence",
    terms: String.raw`(?:AI|artificial intelligence) (?:regulations?|rules|safety|guardrails|safeguards|moratorium|oversight)|moratorium on (?:state )?(?:AI|artificial intelligence)|deepfakes?`,
    up: [String.raw`(?:AI|artificial intelligence) (?:regulations?|rules|safety (?:rules|standards|testing)|guardrails|safeguards|oversight)`],
    down: [String.raw`(?:AI |political |sexual )?deepfakes`, String.raw`(?:a |the )?moratorium on (?:state )?(?:AI|artificial intelligence) (?:laws|regulations?|rules)`],
    upCon: [String.raw`(?:a |the )?moratorium on (?:state )?(?:AI|artificial intelligence) (?:laws|regulations?|rules)`],
    downCon: [String.raw`(?:AI|artificial intelligence) (?:regulations?|rules|guardrails|safeguards|oversight)`],
    pro: [String.raw`\b(?:need\w{0,2}|demand\w{0,3}|want\w{0,2}|call\w{0,3} for|must (?:have|set|pass))\b${GAP}\b(?:AI|artificial intelligence) (?:regulations?|rules|guardrails|safeguards|oversight|safety (?:rules|standards|testing))\b`] },
  kids_online_safety: { label: "Kids Online Safety", pos: "Require online platforms to protect children — safer default settings, age checks and parent controls",
    terms: String.raw`kids online safety(?: act)?|KOSA|COPPA(?: 2\.0)?|children['’]?s online (?:safety|privacy)|age verification|(?:kids|children|minors|teens) online`,
    up: [String.raw`(?:the )?kids online safety act`, String.raw`KOSA`, String.raw`COPPA(?: 2\.0)?`, String.raw`age verification(?: (?:laws?|requirements?|rules))?`, String.raw`(?:our )?(?:kids|children|minors|teens) online`],
    downCon: [String.raw`(?:the )?kids online safety act`, String.raw`KOSA`, String.raw`age verification(?: (?:laws?|requirements?|mandates?))?`] },
  section_230: { label: "Section 230", pos: "Keep Section 230’s legal shield, so websites are not treated as the publisher of what their users post",
    terms: String.raw`section 230|communications decency act|230 (?:protections|immunity|liability shield)`,
    up: [String.raw`section 230(?: protections| immunity)?`],
    downCon: [String.raw`section 230(?: protections| immunity)?`],
    con: [String.raw`\b(?:sunset\w{0,3}|narrow\w{0,3}|rewrit\w{0,3}|overhaul\w{0,3}|reform\w{0,3}|strip\w{0,3})\b${GAP}\bsection 230\b`] },
  china_policy: { label: "Countering China", pos: "Take a firmer line on China’s government — limit its access to U.S. technology, land and investment, and deter it militarily",
    terms: String.raw`communist china|chin(?:a|ese) (?:policy|government|communist party|military)|chinese communist party|CCP|people['’]s republic of china|beijing|export controls|outbound investment`,
    up: [String.raw`(?:tougher |stronger )?export controls`],
    down: [String.raw`(?:the )?(?:chinese communist party|CCP|china|beijing)['’]?s? (?:influence|threat|aggression|espionage|land (?:grabs|purchases))`, String.raw`chinese (?:purchases|ownership) of (?:american |u\.?s\.? )?(?:farm)?land`],
    pro: [String.raw`\b(?:stand\w{0,3} up to|counter\w{0,3}|confront\w{0,3}|get(?:s|ting)? tough on|tougher on|hold\w{0,3})\b${GAP}\b(?:communist )?(?:china|the (?:chinese communist party|CCP)|beijing)\b`],
    con: [String.raw`\b(?:eas\w{0,3}|lift\w{0,3}|loosen\w{0,3}|relax\w{0,3})\b${GAP}\bexport controls\b`] },
  taiwan_support: { label: "Support for Taiwan", pos: "Back Taiwan with U.S. arms sales, security aid and closer ties to deter an attack",
    terms: String.raw`taiwan\w*|taipei`,
    up: [String.raw`taiwan(?:['’]s (?:security|defen[cs]e|democracy|self-defen[cs]e))?`, String.raw`(?:arms sales|security (?:aid|assistance)|military aid) (?:to|for) taiwan`],
    downCon: [String.raw`(?:arms sales|security (?:aid|assistance)|military aid) (?:to|for) taiwan`] },
  tiktok_ban: { label: "TikTok Sell-or-Ban Law", pos: "Require TikTok and other apps controlled by foreign adversaries to cut ties with them or be banned in the U.S.",
    terms: String.raw`tiktok|bytedance|foreign adversary controlled applications?`,
    pro: [String.raw`\bban\w{0,3}\b${GAP}\btiktok\b`, String.raw`\b(?:forc\w{0,3}|requir\w{0,3}|mak\w{0,3})\b${GAP}\b(?:tiktok|bytedance)\b[^.!?]{0,30}\b(?:divest|sell|sale)\w*`],
    con: [String.raw`\b(?:sav(?:e|es|ed|ing)|keep\w{0,3}|protect\w{0,3})\b ?(?:the )?tiktok\b`] },
  russia_sanctions: { label: "Sanctions on Russia", pos: "Keep and tighten U.S. sanctions on Russia’s government, banks and oil trade",
    terms: String.raw`sanctions? (?:on |against )?(?:russia|moscow|putin)\w*|russia\w* sanctions|russian (?:oil|sovereign assets|central bank)|REPO act`,
    up: [String.raw`(?:the )?sanctions (?:on|against) (?:russia|moscow|putin)\w*`, String.raw`(?:the )?russian? sanctions`],
    downCon: [String.raw`(?:the )?sanctions (?:on|against) (?:russia|moscow|putin)\w*`, String.raw`(?:the )?russian? sanctions`],
    pro: [String.raw`\bsanction\w{0,3}\b ?(?:russia|moscow|putin|the kremlin)\b`, String.raw`\b(?:seiz\w{0,3}|confiscat\w{0,4})\b${GAP}\b(?:frozen )?russian (?:sovereign )?assets\b`],
    con: [String.raw`\b(?:lift\w{0,3}|eas\w{0,3}|relax\w{0,3})\b${GAP}\b(?:the )?(?:sanctions (?:on|against) russia|russian? sanctions)\b`] },
  nato_commitment: { label: "NATO Commitment", pos: "Stay in NATO and keep the U.S. pledge to defend its allies",
    terms: String.raw`NATO|north atlantic treaty(?: organization)?|article (?:5|five)`,
    up: [String.raw`(?:our )?(?:commitment to )?NATO(?: alliance| allies| commitments?)?`, String.raw`article (?:5|five)`],
    downCon: [String.raw`(?:u\.?s\.? )?(?:membership in |funding for )?NATO`],
    con: [String.raw`\b(?:withdraw\w{0,3}|leav\w{0,3}|exit\w{0,3}|pull\w{0,3} out)\b ?(?:of |from )?NATO\b`] },
  daca_dreamers: { label: "DACA & Dreamers", pos: "Protect Dreamers brought to the U.S. as children, through DACA and a path to legal status",
    terms: String.raw`DACA|dreamers|deferred action for childhood arrivals|dream act`,
    pro: [String.raw`\b(?:protect\w{0,3}|defend\w{0,3}|support\w{0,3}|stand\w{0,3} (?:up )?(?:for|with)|pass\w{0,3}|sav(?:e|es|ed|ing)|keep\w{0,3}|preserv\w{0,3}|fund\w{0,3})\b${GAP}\b(?:our |the )?(?:dreamers|DACA(?: recipients| program| renewals?)?|dream act)\b`],
    con: [String.raw`\b(?:end\w{0,3}|terminat\w{0,3}|rescind\w{0,3}|deport\w{0,3}|abolish\w{0,3}|scrap\w{0,3}|oppos\w{0,3})\b${GAP}\b(?:the )?(?:dreamers|DACA(?: recipients| program)?|dream act)\b`] },
  asylum_rules: { label: "Tighter Asylum Rules", pos: "Tighten asylum rules, with a higher screening bar and limits on claims made after crossing between ports of entry",
    terms: String.raw`asylum|credible fear|remain in mexico|safe third country`,
    up: [String.raw`remain in mexico(?: policy)?`, String.raw`(?:stricter|tougher|higher) (?:asylum|credible[- ]fear) (?:standards?|rules|screening|bar)`],
    down: [String.raw`asylum (?:fraud|abuse|loopholes?)`],
    upCon: [String.raw`(?:the )?right to (?:seek |claim |apply for )?asylum`, String.raw`asylum seekers`, String.raw`access to asylum`],
    downCon: [String.raw`remain in mexico(?: policy)?`, String.raw`(?:the )?asylum ban`] },
  h1b_visas: { label: "H-1B Skilled-Worker Visas", pos: "Keep and expand H-1B visas for skilled foreign workers",
    terms: String.raw`h-?1b(?: visas?| program)?`,
    up: [String.raw`(?:the )?h-?1b(?: visas?| program)?`],
    downCon: [String.raw`(?:the )?h-?1b(?: visas?| program)?`] },
  proof_of_citizenship: { label: "Proof of Citizenship to Register", pos: "Require documentary proof of U.S. citizenship to register to vote in federal elections",
    terms: String.raw`(?:documentary )?proof of (?:u\.?s\.? )?citizenship|SAVE (?:america )?act|safeguard american voter eligibility`,
    up: [String.raw`(?:the )?SAVE (?:america )?act`, String.raw`(?:documentary )?proof of (?:u\.?s\.? )?citizenship`],
    downCon: [String.raw`(?:the )?SAVE (?:america )?act`] },
  mail_voting: { label: "Vote by Mail", pos: "Protect and expand voting by mail and absentee ballots",
    terms: String.raw`vot(?:e|ing) by mail|mail[- ]in (?:ballots?|voting)|mail (?:ballots?|voting)|absentee (?:ballots?|voting)|(?:ballot )?drop ?box(?:es)?`,
    up: [String.raw`(?:no-excuse )?(?:vote|voting) by mail`, String.raw`mail[- ]in (?:ballots?|voting)`, String.raw`mail (?:ballots?|voting)`, String.raw`absentee (?:ballots?|voting)`, String.raw`(?:ballot )?drop ?box(?:es)?`],
    downCon: [String.raw`(?:vote|voting) by mail`, String.raw`mail[- ]in (?:ballots?|voting)`, String.raw`mail (?:ballots?|voting)`, String.raw`(?:ballot )?drop ?box(?:es)?`] },
  electoral_college: { label: "Electoral College", pos: "Keep the Electoral College for choosing the president",
    terms: String.raw`electoral college|national popular vote(?: interstate compact)?|popular vote compact`,
    up: [String.raw`(?:the )?electoral college`],
    upCon: [String.raw`(?:a |the )?national popular vote(?: interstate compact)?`, String.raw`(?:the )?popular vote compact`],
    downCon: [String.raw`(?:the )?electoral college`] },
  nuclear_power: { label: "Nuclear Power", pos: "Build more nuclear power plants, including new small reactors",
    terms: String.raw`nuclear (?:power|energy|reactors?|plants?|power plants?)|small modular reactors?|advanced nuclear`,
    up: [String.raw`(?:new |advanced )?nuclear (?:power|energy|reactors?|plants?|power plants?)`, String.raw`(?:small modular|advanced) reactors?`],
    downCon: [String.raw`(?:new )?nuclear (?:power|energy|reactors?|plants?|power plants?)`] },
  nuclear_waste_storage: { label: "Nuclear Waste Storage", pos: "License and build places to store and dispose of spent nuclear fuel and high-level waste",
    terms: String.raw`nuclear waste|spent (?:nuclear )?fuel|high-level (?:radioactive )?waste|yucca mountain|(?:consolidated )?interim storage|nuclear (?:waste )?repositor(?:y|ies)`,
    up: [String.raw`(?:the )?yucca mountain(?: repository| project| site)?`, String.raw`(?:a |the )?(?:permanent )?nuclear (?:waste )?repositor(?:y|ies)`, String.raw`(?:consolidated )?interim storage(?: facilit(?:y|ies))?`],
    downCon: [String.raw`(?:the )?yucca mountain(?: repository| project| site)?`, String.raw`(?:consolidated )?interim storage(?: facilit(?:y|ies))?`, String.raw`(?:a |the )?nuclear waste (?:dump|site|storage)`] },
  immigrant_benefits: { label: "Immigrant Benefit Eligibility", pos: "Keep federal benefits, such as housing aid, from people who are in the U.S. unlawfully",
    terms: String.raw`(?:benefits|housing (?:assistance|aid)|welfare|public benefits)\W+(?:for|to)\W+(?:illegal (?:aliens|immigrants)|undocumented (?:immigrants|people)|non-?citizens)|(?:illegal (?:aliens|immigrants)|undocumented (?:immigrants|people)|non-?citizens)\W+(?:benefits|welfare|housing (?:assistance|aid))|public charge`,
    pro: [String.raw`\b(?:end\w{0,3}|stop\w{0,3}|cut\w{0,3}|bar\w{0,3}|ban\w{0,3}|block\w{0,3}|deny\w{0,3}|deni\w{0,3}|prohibit\w{0,3})\b${GAP}\b(?:federal )?(?:benefits|housing (?:assistance|aid)|welfare)\b[^.!?]{0,20}\b(?:for|to)\b[^.!?]{0,15}\b(?:illegal (?:aliens|immigrants)|undocumented (?:immigrants|people))\b`],
    con: [String.raw`\b(?:expand\w{0,3}|extend\w{0,3}|restor\w{0,3}|provid\w{0,3}|giv\w{0,3}|protect\w{0,3})\b${GAP}\b(?:federal )?(?:benefits|housing (?:assistance|aid)|welfare)\b[^.!?]{0,20}\b(?:for|to)\b[^.!?]{0,15}\b(?:undocumented (?:immigrants|people)|immigrants regardless of status)\b`] },
  ev_mandates: { label: "Electric-Vehicle Rules & Credits", pos: "Keep rules and tax credits that push a growing share of new cars and trucks to be electric",
    terms: String.raw`EV mandates?|electric[- ]vehicle (?:mandates?|tax credits?|rules)|zero[- ]emission vehicles?|advanced clean (?:cars|trucks)|(?:clean vehicle|EV) (?:tax )?credits?|gas(?:oline)?[- ]car ban`,
    up: [String.raw`(?:the )?(?:clean vehicle|EV|electric[- ]vehicle) (?:tax )?credits?`, String.raw`zero[- ]emission vehicles?`],
    downCon: [String.raw`(?:the )?(?:clean vehicle|EV|electric[- ]vehicle) (?:tax )?credits?`, String.raw`(?:the )?advanced clean (?:cars|trucks)(?: II)?(?: (?:rule|waiver|mandate))?`, String.raw`(?:the )?(?:EV|electric[- ]vehicle) mandates?`, String.raw`(?:california['’]s |the )?gas(?:oline)?[- ]car ban`] },
  death_penalty: { label: "Death Penalty", pos: "Keep and use the death penalty for the worst crimes",
    terms: String.raw`death penalty|capital punishment|death row|death sentences?`,
    up: [String.raw`(?:the )?death penalty`, String.raw`capital punishment`],
    downCon: [String.raw`(?:the )?death penalty`, String.raw`capital punishment`],
    con: [String.raw`\bmoratorium on (?:federal |state )?executions\b`] },
  police_reform: { label: "Police Accountability Rules", pos: "Set national rules for police conduct — limits on chokeholds and no-knock warrants, a misconduct registry and narrower qualified immunity",
    terms: String.raw`police (?:reform|accountability|misconduct)|qualified immunity|chokeholds?|no[- ]knock (?:warrants?|raids?)|justice in policing act`,
    up: [String.raw`police (?:reform|accountability)`, String.raw`(?:the )?(?:george floyd )?justice in policing act`],
    down: [String.raw`qualified immunity`, String.raw`chokeholds?`, String.raw`no[- ]knock (?:warrants?|raids?)`, String.raw`police misconduct`],
    upCon: [String.raw`qualified immunity`],
    downCon: [String.raw`(?:the )?(?:george floyd )?justice in policing act`] },
  trans_athletes: { label: "Transgender Athletes", pos: "Let transgender students and athletes compete on teams that match their gender identity",
    terms: String.raw`trans(?:gender)? (?:athletes?|students?|girls|women)|(?:women|girls)['’]?s? sports|protection of women and girls in sports act`,
    up: [String.raw`trans(?:gender)? (?:athletes?|students?)`],
    upCon: [String.raw`fairness in (?:women|girls)['’]?s? sports`, String.raw`(?:the )?protection of women and girls in sports act`],
    downCon: [String.raw`trans(?:gender)? (?:athletes?|students?)`],
    con: [String.raw`\b(?:protect\w{0,3}|sav(?:e|es|ed|ing)|defend\w{0,3})\b (?:(?:women|girls)['’]?s? sports)\b`] },
  // The more keys pass, batch 2 (Dec 2026): 26 more keys added to the register, no position
  // seeded. Terms are kept narrow so the neighbouring keys' reads do not move.
  child_tax_credit: { label: "Child Tax Credit", pos: "Keep and expand the child tax credit, including for families with low earnings",
    terms: String.raw`child tax credit|CTC`,
    up: [String.raw`(?:the )?(?:expanded |refundable )?child tax credit`, String.raw`(?:the )?CTC`],
    downCon: [String.raw`(?:the )?(?:expanded |refundable )?child tax credit`] },
  snap_benefits: { label: "SNAP Food Assistance", pos: "Protect SNAP food assistance funding and eligibility",
    terms: String.raw`SNAP(?! work requirements?)|food stamps?(?! work requirements?)|supplemental nutrition assistance program`,
    up: [String.raw`(?:the )?(?:SNAP|food stamps?)(?: benefits| funding| program)?`, String.raw`supplemental nutrition assistance program`],
    down: [String.raw`(?:the )?(?:SNAP|food stamps?) (?:cuts?|fraud)`],
    downCon: [String.raw`(?:the )?(?:SNAP|food stamps?)(?: benefits| funding| program)?(?! (?:work requirements?|cuts?|fraud))`] },
  postal_service: { label: "U.S. Postal Service", pos: "Keep the Postal Service public and fully funded, with no privatization",
    terms: String.raw`postal service|USPS|post office|postal reform`,
    up: [String.raw`(?:the )?(?:U\.?S\.? )?postal service`, String.raw`USPS`, String.raw`(?:our |the )?post offices?`],
    downCon: [String.raw`(?:the )?(?:U\.?S\.? )?postal service`, String.raw`USPS`],
    con: [String.raw`\bprivatiz\w{0,3}\b${GAP}\b(?:the )?(?:U\.?S\.? )?(?:postal service|USPS)\b`] },
  antitrust_big_tech: { label: "Big Tech Antitrust", pos: "Use antitrust law to break up or restrain the largest technology companies",
    terms: String.raw`(?:big tech|tech giants?|technology companies|google|amazon|apple|meta|facebook) (?:antitrust|monopol\w+)|antitrust (?:lawsuits?|enforcement|cases?)|break(?:ing)? up (?:big tech|google|amazon|meta|facebook|apple)`,
    down: [String.raw`(?:big tech|tech) monopolies`],
    upCon: [String.raw`(?:big tech|tech) (?:companies|giants)`],
    pro: [String.raw`\bbreak(?:ing)? up\b${GAP}\b(?:big tech|google|amazon|meta|facebook|apple|tech giants?)\b`, String.raw`\b(?:enforc\w{0,3}|us\w{0,3}|strengthen\w{0,3}|pass\w{0,3})\b${GAP}\bantitrust\b${GAP}\b(?:big tech|tech giants?|google|amazon|meta|facebook|apple)\b`] },
  chips_manufacturing: { label: "CHIPS & Factory Incentives", pos: "Keep public subsidies and tax credits that bring chip and other advanced factories to the U.S.",
    terms: String.raw`chips (?:and science )?act|semiconductor (?:manufacturing|plants?|fabs?|industry)|chip (?:plants?|manufacturing|factories)`,
    up: [String.raw`(?:the )?chips (?:and science )?act`, String.raw`(?:domestic )?semiconductor (?:manufacturing|plants?|production)`, String.raw`chip (?:plants?|manufacturing|production)`],
    downCon: [String.raw`(?:the )?chips (?:and science )?act`],
    pro: [String.raw`\b(?:vot\w{0,3} for|back\w{0,3}|support\w{0,3}|pass\w{0,3}|wrote|author\w{0,3})\b${GAP}\bchips (?:and science )?act\b`] },
  retirement_savings: { label: "Retirement Savings", pos: "Help workers save for retirement through 401(k) access, auto-enrollment and savings incentives",
    terms: String.raw`retirement (?:savings|accounts?|plans?)|401\(?k\)?s?|IRAs?|SECURE (?:2\.0 )?Act`,
    up: [String.raw`(?:the )?SECURE (?:2\.0 )?Act`, String.raw`(?:workers['’] )?retirement (?:savings|accounts|plans)`, String.raw`401\(?k\)?s?`],
    downCon: [String.raw`(?:the )?SECURE (?:2\.0 )?Act`, String.raw`(?:workers['’] )?retirement (?:savings|accounts)`] },
  insulin_costs: { label: "Insulin Costs", pos: "Cap what patients pay for insulin",
    terms: String.raw`insulin(?: (?:cap|prices?|costs?|copays?))?`,
    up: [String.raw`(?:the )?\$?35 (?:a month )?insulin(?: cap)?`, String.raw`(?:the )?insulin (?:cap|price cap|copay cap)`],
    down: [String.raw`(?:the )?(?:high )?(?:cost|price)s? of insulin`, String.raw`insulin (?:prices|costs)`],
    downCon: [String.raw`(?:the )?insulin (?:cap|price cap|copay cap)`],
    pro: [String.raw`\bcapp?(?:ed|ing|s)?\b${GAP}\binsulin\b`] },
  opioid_crisis: { label: "Opioid Crisis Response", pos: "Fund treatment, overdose-reversal drugs and prevention to fight the opioid crisis",
    terms: String.raw`opioid (?:crisis|epidemic|treatment|addiction)|overdose(?: deaths?| prevention)?|naloxone|narcan`,
    up: [String.raw`(?:the )?(?:opioid|overdose) (?:treatment|prevention|response)`, String.raw`naloxone`, String.raw`narcan`],
    problems: [String.raw`(?:the )?(?:opioid (?:crisis|epidemic)|overdose deaths?)`] },
  food_safety: { label: "Food Dyes & Additives", pos: "Limit artificial dyes, additives and ultra-processed ingredients in the food supply",
    terms: String.raw`food dyes?|artificial (?:dyes?|colors?|colours?)|food additives?|ultra-?processed|GRAS loophole|red (?:no\. ?)?(?:3|40)`,
    down: [String.raw`(?:artificial |synthetic |petroleum-based )?(?:food )?dyes`, String.raw`(?:harmful )?food additives`, String.raw`ultra-?processed (?:foods?|ingredients)`, String.raw`(?:the )?GRAS loophole`],
    upCon: [String.raw`(?:artificial |synthetic )?food dyes`],
    pro: [String.raw`\b(?:clos\w{0,3}|end\w{0,3}|fix\w{0,3})\b${GAP}\b(?:the )?GRAS loophole\b`],
    problems: [String.raw`(?:artificial |synthetic )?food dyes`, String.raw`ultra-?processed (?:foods?|ingredients)`] },
  food_drug_safety: { label: "Food Safety & FDA Oversight", pos: "Fund and strengthen federal food and drug safety oversight, including FDA and USDA food inspection",
    terms: String.raw`food safety|food recalls?|foodborne illness|food and drug safety|fda (?:funding|oversight)`,
    up: [String.raw`(?:strong |stronger )?food safety(?: rules| oversight| inspections?)?`, String.raw`(?:the )?fda(?:'s)? (?:funding|oversight)`],
    downCon: [String.raw`(?:the )?food safety (?:rules|regulations|mandates)`] },
  mifepristone: { label: "Abortion Pill Access", pos: "Keep mifepristone (the abortion pill) available, including by telehealth and mail",
    terms: String.raw`mifepristone|abortion pills?|medication abortion|chemical abortion|comstock act`,
    up: [String.raw`(?:access to )?(?:mifepristone|(?:the )?abortion pills?|medication abortion)`],
    downCon: [String.raw`(?:the )?abortion pills?`, String.raw`chemical abortions?`, String.raw`mifepristone`] },
  contraception_access: { label: "Contraception Access", pos: "Protect access to birth control, including over-the-counter and insurance coverage",
    terms: String.raw`contracepti\w+|birth control|title x|right to contraception`,
    up: [String.raw`(?:access to )?(?:contracepti\w+|birth control)`, String.raw`(?:the )?right to contraception`, String.raw`(?:the )?title x(?: program| funding)?`],
    downCon: [String.raw`(?:access to )?(?:contracepti\w+|birth control)`, String.raw`(?:the )?right to contraception`] },
  federal_workforce_cuts: { label: "Federal Workforce Cuts", pos: "Shrink the federal workforce through layoffs, buyouts and hiring freezes",
    terms: String.raw`federal (?:workforce|employees|workers)|reductions? in force|DOGE (?:layoffs|cuts)|hiring freeze|deferred resignation`,
    down: [String.raw`(?:the )?federal (?:workforce|bureaucracy)`, String.raw`(?:the )?(?:federal )?(?:government )?workforce`],
    upCon: [String.raw`(?:our )?federal (?:workforce|employees|workers)`, String.raw`(?:the )?civil service`],
    downCon: [String.raw`(?:the )?(?:DOGE )?(?:layoffs|firings|reductions? in force)`],
    pro: [String.raw`\b(?:shrink\w{0,3}|downsiz\w{0,3}|cut\w{0,3}|reduc\w{0,3})\b${GAP}\b(?:the )?federal (?:workforce|payroll|headcount)\b`] },
  usaid_foreign_aid: { label: "USAID & Foreign Aid Cuts", pos: "Close or cut back USAID and reduce U.S. foreign aid",
    terms: String.raw`USAID|(?:u\.?s\.? )?agency for international development|foreign (?:aid|assistance)`,
    down: [String.raw`USAID`, String.raw`(?:u\.?s\.? )?agency for international development`, String.raw`(?:u\.?s\.? |american )?foreign (?:aid|assistance)`],
    upCon: [String.raw`USAID`, String.raw`(?:u\.?s\.? )?agency for international development`, String.raw`(?:u\.?s\.? |american )?foreign (?:aid|assistance)`],
    downCon: [String.raw`(?:the )?(?:cuts? to|elimination of|closure of) (?:USAID|foreign aid)`],
    pro: [String.raw`\b(?:shut\w{0,3} down|clos\w{0,3}|dismantl\w{0,3}|fold\w{0,3})\b${GAP}\b(?:USAID|(?:the )?(?:u\.?s\.? )?agency for international development)\b`] },
  congress_pay: { label: "Congressional Pay", pos: "Freeze or limit pay raises for members of Congress, and cut their pay if the budget is late",
    terms: String.raw`congressional (?:pay|salar\w+)|(?:pay|salary) (?:raises?|increases?) for (?:members of )?congress|no budget,? no pay|members of congress (?:pay|salary)`,
    up: [String.raw`(?:the )?no budget,? no pay(?: act)?`],
    down: [String.raw`(?:automatic )?(?:congressional |member )?pay raises?`, String.raw`congressional (?:pay|salaries)`],
    pro: [String.raw`\b(?:freez\w{0,3}|cap\w{0,3}|cut\w{0,3}|limit\w{0,3})\b${GAP}\b(?:congressional |member |our own )?(?:pay|salar\w+)\b`],
    con: [String.raw`\b(?:raise\w{0,3}|increas\w{0,3})\b${GAP}\b(?:congressional|members?['’]?s?|our own) (?:pay|salar\w+)\b`] },
  scotus_ethics: { label: "Supreme Court Ethics Code", pos: "Require a binding ethics code, gift limits and recusal rules for Supreme Court justices",
    terms: String.raw`(?:supreme court|scotus|justices?)[^.!?]{0,20}ethics|ethics (?:code|rules) for (?:the )?(?:supreme court|justices)|(?:justices?|supreme court) recusal|gifts to (?:supreme court )?justices`,
    up: [String.raw`(?:a )?(?:binding )?(?:supreme court )?ethics code`, String.raw`(?:supreme court|justice) recusal(?: rules)?`, String.raw`(?:the )?supreme court ethics,? recusal,? and transparency act`],
    downCon: [String.raw`(?:a )?(?:binding )?supreme court ethics code`, String.raw`(?:the )?supreme court ethics,? recusal,? and transparency act`],
    pro: [String.raw`\b(?:need\w{0,2}|requir\w{0,3}|must have|want\w{0,2}|demand\w{0,3}|vot\w{0,3} for)\b${GAP}\b(?:a |the )?(?:binding |enforceable )?(?:(?:supreme court|justices?) )?ethics (?:code|rules)\b`] },
  dc_statehood: { label: "D.C. Statehood", pos: "Make Washington, D.C. the 51st state, with full representation in Congress",
    terms: String.raw`(?:d\.?c\.?|washington,? d\.?c\.?|district of columbia) statehood|51st state|washington,? d\.?c\.? admission act`,
    up: [String.raw`(?:d\.?c\.?|washington,? d\.?c\.?) statehood`, String.raw`(?:the )?washington,? d\.?c\.? admission act`],
    downCon: [String.raw`(?:d\.?c\.?|washington,? d\.?c\.?) statehood`, String.raw`(?:the )?washington,? d\.?c\.? admission act`] },
  dc_home_rule: { label: "D.C. Self-Rule (Home Rule)", pos: "Leave D.C.’s own laws to its elected local government",
    terms: String.raw`(?:d\.?c\.?|washington,? d\.?c\.?|district of columbia)(?:['’]s)? home rule|home rule act`,
    up: [String.raw`(?:d\.?c\.?|washington,? d\.?c\.?)(?:['’]s)? home rule`, String.raw`(?:the )?(?:d\.?c\.? |district of columbia )?home rule act`],
    downCon: [String.raw`(?:d\.?c\.?|washington,? d\.?c\.?)(?:['’]s)? home rule`, String.raw`(?:the )?(?:d\.?c\.? |district of columbia )?home rule act`] },
  puerto_rico_status: { label: "Puerto Rico Statehood", pos: "Admit Puerto Rico as a state if its voters choose it",
    terms: String.raw`puerto rico(?:['’]s)? (?:statehood|status|admission)|puerto rico (?:is )?(?:a )?(?:future )?state`,
    up: [String.raw`puerto rico(?:['’]s)? statehood`, String.raw`(?:the )?puerto rico admission act`],
    downCon: [String.raw`puerto rico(?:['’]s)? statehood`, String.raw`(?:the )?puerto rico admission act`] },
  ranked_choice_voting: { label: "Ranked-Choice Voting", pos: "Let states and cities use ranked-choice voting",
    terms: String.raw`ranked[- ]choice(?: voting)?|instant[- ]runoff|RCV`,
    up: [String.raw`ranked[- ]choice(?: voting)?`, String.raw`instant[- ]runoff(?: voting)?`],
    downCon: [String.raw`ranked[- ]choice(?: voting)?`, String.raw`instant[- ]runoff(?: voting)?`],
    con: [String.raw`\bban\w{0,3}\b${GAP}\branked[- ]choice\b`] },
  foreign_election_interference: { label: "Foreign Election Interference", pos: "Block foreign money, hacking and influence campaigns aimed at U.S. elections",
    terms: String.raw`foreign (?:election )?interference|foreign (?:money|donations?|influence|nationals?) in (?:our |u\.?s\.? )?(?:elections?|campaigns?|politics)|election interference`,
    down: [String.raw`foreign (?:election )?interference`, String.raw`foreign (?:money|donations?|influence) in (?:our |u\.?s\.? )?(?:elections?|campaigns?|politics)`],
    problems: [String.raw`foreign (?:election )?interference`] },
  cartel_strikes: { label: "Military Strikes on Cartels", pos: "Use U.S. military force against drug cartels, including strikes at sea and abroad",
    terms: String.raw`(?:strikes?|military (?:force|action)|force) (?:on|against) (?:the )?(?:drug )?cartels?|(?:boat|drug boat|vessel) strikes?|cartels? (?:as )?(?:foreign )?terrorist|narco-?terrorists?`,
    pro: [String.raw`\b(?:strik\w{0,3}|us\w{0,3} (?:military )?force|authoriz\w{0,3} (?:military )?force|target\w{0,3})\b${GAP}\b(?:the )?(?:drug )?(?:cartels?|narco-?terrorists?|drug boats?)\b`],
    con: [String.raw`\b(?:illegal|unlawful|unconstitutional|unauthorized)\b[^.!?]{0,30}\b(?:boat strikes?|strikes? (?:on|against) (?:drug )?(?:boats?|cartels?))\b`, String.raw`\b(?:end\w{0,3}|stop\w{0,3}|halt\w{0,3}|oppos\w{0,3})\b${GAP}\b(?:the )?(?:boat|drug boat) strikes?\b`, String.raw`\b(?:boat|drug boat) strikes?\b[^.!?]{0,30}\b(?:are |is )?(?:illegal|unlawful|unconstitutional)\b`] },
  cybersecurity: { label: "Cybersecurity", pos: "Strengthen cyber defenses for federal systems and critical infrastructure, with reporting rules for attacks",
    terms: String.raw`cyber ?security|cyber ?attacks?|ransomware|CISA|cyber incident reporting`,
    up: [String.raw`(?:our )?cyber ?security(?: defenses| funding)?`, String.raw`(?:the )?CISA`, String.raw`(?:the )?cyber incident reporting (?:act|rules)`],
    downCon: [String.raw`(?:the )?CISA(?: funding| authority)?`, String.raw`(?:the )?cyber incident reporting (?:act|rules)`],
    problems: [String.raw`ransomware(?: attacks)?`, String.raw`cyber ?attacks?`] },
  north_korea_policy: { label: "North Korea Pressure", pos: "Keep sanctions and military deterrence in place against North Korea’s nuclear program",
    terms: String.raw`north korea\w*|pyongyang|kim jong[- ]un|DPRK`,
    pro: [String.raw`(?<!\b(?:lift|eas|relax|drop|end|remov)\w*\s(?:the\s)?)\b(?:sanction\w{0,3}|deter\w{0,3}|confront\w{0,3}|counter\w{0,3}|tighten\w{0,3})\b${GAP}\b(?:north korea\w*|pyongyang|kim jong[- ]un)\b`],
    con: [String.raw`\b(?:eas\w{0,3}|lift\w{0,3}|relax\w{0,3}|drop\w{0,3})\b${GAP}\b(?:the )?(?:sanctions (?:on|against) north korea|north korea(?:n)? sanctions)\b`] },
  military_pay_families: { label: "Military Pay & Families", pos: "Raise pay and allowances for service members and fund child care and support for military families",
    terms: String.raw`(?:military|troop|service ?member)s?(?: pay|'? pay)|pay raise for (?:our )?(?:troops|service ?members)|basic allowance for housing|military (?:housing allowance|child care|families|spouses)|military family (?:programs|support)`,
    up: [String.raw`(?:a |the )?(?:military|troop) pay raise`, String.raw`pay raise for (?:our )?(?:troops|service ?members)`, String.raw`(?:military|service ?member) (?:pay|housing allowances?|child care)`, String.raw`(?:support for )?military (?:families|spouses)`],
    downCon: [String.raw`(?:the )?(?:military|troop) pay raise`, String.raw`(?:the )?basic allowance for housing`] },
  nuclear_weapons: { label: "Nuclear Weapons & Deterrence", pos: "Keep and modernize U.S. nuclear forces, including new missiles, submarines and the warhead program",
    terms: String.raw`nuclear (?:weapons|deterrent|deterrence|triad|arsenal|modernization|stockpile|forces)|sentinel (?:icbm|missile)|\bICBMs?\b|\bNNSA\b|arms control|new start`,
    up: [String.raw`(?:our |the )?(?:u\.?s\.? )?nuclear (?:deterrent|deterrence|triad|modernization)`, String.raw`(?:the )?sentinel (?:icbm|missile)`, String.raw`(?:the )?nuclear (?:weapons )?(?:stockpile|arsenal)`],
    downCon: [String.raw`(?:the )?nuclear (?:modernization|weapons program|arsenal)`, String.raw`(?:the )?sentinel (?:icbm|missile)`, String.raw`new (?:nuclear )?weapons`] },
  military_cyber_ai: { label: "Military Cyber & AI", pos: "Build up Cyber Command and bring artificial intelligence into the military",
    terms: String.raw`cyber command|cybercom|cyber mission force|(?:military|pentagon|defense department) (?:ai|artificial intelligence)|(?:ai|artificial intelligence) (?:in|for) (?:the )?(?:military|defense)|autonomous weapons`,
    up: [String.raw`(?:u\.?s\.? )?cyber command`, String.raw`(?:the )?cyber mission force`, String.raw`(?:military|pentagon) (?:ai|artificial intelligence)`],
    downCon: [String.raw`(?:military|pentagon) (?:ai|artificial intelligence)`, String.raw`autonomous weapons`] },
  military_draft: { label: "Draft Registration", pos: "Keep Selective Service draft registration in place",
    terms: String.raw`selective service|military draft|(?:draft|conscription)(?: registration)?|register for the draft`,
    up: [String.raw`(?:the )?selective service(?: system| registration)?`, String.raw`draft registration`],
    downCon: [String.raw`(?:the )?selective service(?: system| registration)?`, String.raw`draft registration`],
    con: [String.raw`\b(?:end\w{0,3}|abolish\w{0,3}|eliminat\w{0,3}|repeal\w{0,3})\b${GAP}\b(?:the )?(?:military )?draft\b`] },
  same_sex_marriage: { label: "Same-Sex Marriage", pos: "Protect the legal right of same-sex couples to marry",
    terms: String.raw`same[- ]sex marriage|gay marriage|marriage equality|respect for marriage act|obergefell`,
    up: [String.raw`same[- ]sex marriage`, String.raw`(?:the )?respect for marriage act`, String.raw`marriage equality`, String.raw`gay marriage`],
    downCon: [String.raw`same[- ]sex marriage`, String.raw`(?:the )?respect for marriage act`, String.raw`marriage equality`, String.raw`gay marriage`],
    pro: [String.raw`\b(?:vot\w{0,3} for|back\w{0,3}|support\w{0,3}|pass\w{0,3}|cosponsor\w{0,3})\b${GAP}\brespect for marriage act\b`],
    con: [String.raw`\boverturn\w{0,3}\b${GAP}\bobergefell\b`] },
  english_official_language: { label: "English as the Official Language", pos: "Make English the official language of the United States",
    terms: String.raw`official language|english[- ]only|english as (?:the |our )?(?:official|national) language`,
    up: [String.raw`(?:the )?english language unity act`],
    downCon: [String.raw`(?:the )?english language unity act`],
    pro: [String.raw`(?<!\b(?:oppos|against|not|never|n['’]t)\w*\s(?:\w+\s){0,2})\b(?:support\w{0,3}|back\w{0,3}|want\w{0,2}|declar\w{0,3}|establish\w{0,3})\b${GAP}\benglish\b${GAP}\b(?:official|national) language\b`, String.raw`(?<!\b(?:oppos|against|not|never|n['’]t)\w*\s(?:\w+\s){0,2})\bmak\w{0,3}\b${GAP}\benglish\b${GAP}\b(?:official|national) language\b`],
    con: [String.raw`\b(?:oppos\w{0,3}|against)\b${GAP}\bmaking english\b${GAP}\b(?:official|national) language\b`] },
  flag_burning: { label: "Flag Burning", pos: "Make burning the U.S. flag illegal",
    terms: String.raw`flag[- ]burning|burn(?:ing|s)? (?:the |an? )?(?:american |u\.?s\.? )?flag|flag desecration|flag protection amendment`,
    pro: [String.raw`\b(?:ban\w{0,3}|outlaw\w{0,3}|crimin\w{0,5}|prosecut\w{0,3}|mak\w{0,3} (?:it )?illegal)\b${GAP}\b(?:flag[- ]burning|burning (?:the |an? )?(?:american )?flag|flag desecration)\b`, String.raw`\b(?:flag protection amendment)\b`],
    con: [String.raw`\bburning (?:the |an? )?(?:american )?flag\b[^.!?]{0,40}\b(?:is |as )?(?:protected|free) (?:speech|expression)\b`, String.raw`\bprotected (?:speech|expression)\b[^.!?]{0,30}\bflag[- ]burning\b`] },
  // The more keys pass, batch 3 (Dec 2026): 26 more keys added to the register, no position
  // seeded. Terms are kept narrow so the neighbouring keys' reads do not move.
  no_tax_on_tips: { label: "No Tax on Tips", pos: "Exempt tips from federal income tax",
    terms: String.raw`no tax on tips|taxes? on tips|tips? deduction|tip income`,
    up: [String.raw`(?:the )?no tax on tips(?: act| deduction| provision)?`, String.raw`(?:a |the )?tips? deduction`],
    down: [String.raw`(?<!\bno )(?:the )?(?:federal )?(?:income )?tax(?:es)? on tips`],
    downCon: [String.raw`(?:the )?tips? deduction`, String.raw`(?:the )?no tax on tips(?: act| deduction| provision)?`],
    pro: [String.raw`(?<!\b(?:oppos|against|reject|repeal|end|block)\w*\s(?:\w+\s){0,2})\bno tax on tips\b`] },
  estate_tax: { label: "Keep the Estate Tax", pos: "Keep a federal estate tax on very large inheritances",
    terms: String.raw`estate tax|death tax|inheritance tax|estate (?:tax )?exemption|stepped-up basis`,
    up: [String.raw`(?:the )?(?:federal )?estate tax`],
    down: [String.raw`(?:estate tax|stepped-up basis) loopholes?`, String.raw`(?:the )?stepped-up basis`],
    downCon: [String.raw`(?:the )?(?:federal )?(?:estate|death|inheritance) tax(?! loopholes?)`],
    pro: [String.raw`\b(?:clos\w+|end\w*|stop\w*)\b${GAP}\b(?:estate tax|stepped-up basis) loopholes?\b`, String.raw`\b(?:rais\w{0,3}|increas\w{0,3}|restor\w{0,3}|lower\w*)\b${GAP}\b(?:the )?estate tax(?: rate)?\b(?!${GAP}\bexemption)`] },
  corporate_tax_rate: { label: "Raise Corporate Taxes", pos: "Raise the corporate income tax rate",
    terms: String.raw`corporate (?:income )?tax(?:es)?(?: rate)?|corporate (?:minimum|rate)|global minimum tax`,
    down: [String.raw`corporate (?:tax )?(?:loopholes?|dodging|avoidance|tax havens?)`],
    downCon: [String.raw`(?:the )?corporate (?:income )?tax(?:es)?(?: rate)?(?! (?:loopholes?|dodging|avoidance|havens?))`],
    pro: [String.raw`\b(?:clos\w+|end\w*|stop\w*)\b${GAP}\bcorporate (?:tax )?(?:loopholes?|dodging|avoidance|tax havens?)\b`, String.raw`\b(?:rais\w{0,3}|increas\w{0,3}|hik\w{0,3}|restor\w{0,3})\b${GAP}\bcorporate (?:income )?tax(?:es)?(?: rate)?\b`, String.raw`\bcorporate minimum tax\b`, String.raw`\bmak\w{0,3} (?:big |large )?corporations pay (?:their )?fair share\b`] },
  irs_funding: { label: "IRS Funding", pos: "Fund the IRS, including more staff to collect taxes owed and help filers",
    terms: String.raw`irs (?:funding|budget|enforcement|staffing|audits?|agents?|workforce)|(?:funding|money|staff|staffing) (?:for|to) the irs|internal revenue service|\bthe irs\b`,
    up: [String.raw`(?:the )?(?:irs|internal revenue service)(?: funding| budget| staffing| workforce)?`],
    downCon: [String.raw`(?:the )?(?:irs|internal revenue service)(?: funding| budget| staffing| workforce| enforcement)?`],
    pro: [String.raw`\b(?:add|hire|hiring|more)\b${GAP}\birs (?:agents?|staff|employees|auditors)\b`] },
  doge: { label: "Department of Government Efficiency (DOGE)", pos: "Keep the Department of Government Efficiency (DOGE) and write it into law",
    terms: String.raw`department of government efficiency|u\.?s\.? doge service|doge service|\bdoge\b (?:office|agency|team)`,
    up: [String.raw`(?:the )?(?:department of government efficiency|doge)`],
    downCon: [String.raw`(?:the )?(?:department of government efficiency|doge)`],
    pro: [String.raw`\b(?:codif\w+|make\w* permanent|keep\w*|fund\w*)\b${GAP}\b(?:the )?(?:department of government efficiency|doge)\b`],
    con: [String.raw`\b(?:defund\w*|abolish\w*|eliminat\w+|repeal\w*|shut\w* down|end\w*)\b${GAP}\b(?:the )?(?:department of government efficiency|doge)\b`] },
  ai_jobs_automation: { label: "AI and Jobs", pos: "Protect workers from AI job losses with notice, retraining and limits on replacing staff",
    terms: String.raw`ai (?:job|jobs|layoffs?|displacement)|(?:job|jobs) (?:loss|losses|lost) (?:to|from) (?:ai|automation)|(?:ai|robots?|automation)(?: from)? (?:taking|replacing|eliminating|destroying) (?:our |american |millions of )?(?:jobs|workers)|workers? (?:displaced|replaced) by (?:ai|automation)|automation`,
    pro: [String.raw`\b(?:stop\w*|prevent\w*|end\w*)\b${GAP}\b(?:ai|robots?|automation)\b${GAP}\b(?:taking|replacing|eliminating|destroying)\b${GAP}\b(?:jobs|workers)\b`, String.raw`\b(?:protect\w{0,3}|defend\w{0,3}|shield\w{0,3}|safeguard\w{0,3})\b${GAP}\b(?:workers?|jobs?)\b${GAP}\b(?:from|against)\b${GAP}\b(?:ai|automation|artificial intelligence)\b`, String.raw`\b(?:retrain\w*|reskill\w*|upskill\w*)\b${GAP}\b(?:workers?)\b${GAP}\b(?:displaced|laid off|hurt|replaced) by (?:ai|automation)\b`, String.raw`\bai (?:layoff|job) (?:notice|reporting|protections?)\b`],
    con: [String.raw`\bai (?:will )?creat\w+ more jobs than it (?:destroys|eliminates|replaces)\b`],
    problems: [String.raw`(?:ai|automation)(?:[- ]driven)? (?:job (?:loss(?:es)?|displacement)|layoffs?)`, String.raw`(?:ai|robots?)(?: from)? (?:taking|replacing) (?:our |american )?(?:jobs|workers)`] },
  right_to_repair: { label: "Right to Repair", pos: "Require makers to sell the parts, tools and manuals people need to fix their own devices",
    terms: String.raw`right[- ]to[- ]repair|repair (?:rights?|restrictions?|monopol\w+|bans?)|fair repair|repair act|repair (?:their|our) own (?:equipment|tractors?|phones?|devices?)`,
    up: [String.raw`(?:the )?(?:right[- ]to[- ]repair|fair repair act|repair act)`, String.raw`(?:farmers[’']? |consumers[’']? )?right to repair`],
    down: [String.raw`repair (?:restrictions?|monopol\w+|bans?)`],
    downCon: [String.raw`(?:the )?(?:right[- ]to[- ]repair|fair repair act)`],
    pro: [String.raw`(?<!\b(?:oppos|against|reject|repeal|end|block)\w*\s(?:\w+\s){0,2})\bright[- ]to[- ]repair\b(?!${GAP}\b(?:ban|restrict|limit))`] },
  noncompete_agreements: { label: "Noncompete Agreements", pos: "Ban or sharply limit noncompete agreements that keep workers from changing jobs",
    terms: String.raw`non-?compete\w*|noncompete agreements?|non-compete clauses?|workforce mobility act`,
    up: [String.raw`(?:the )?(?:ftc[’']?s )?non-?compete (?:ban|rule)`, String.raw`(?:the )?workforce mobility act`],
    down: [String.raw`(?:the )?non-?compete(?: agreements?| clauses?)?s?(?! (?:ban|rule))`],
    upCon: [String.raw`(?:the )?non-?compete(?: agreements?| clauses?)?s?(?! (?:ban|rule))`],
    downCon: [String.raw`(?:the )?(?:ftc[’']?s )?non-?compete (?:ban|rule)`] },
  gig_worker_rights: { label: "Gig Worker Rights", pos: "Give gig and app-based workers employee protections and benefits",
    terms: String.raw`gig (?:workers?|economy|drivers?|work)|independent contractors?|worker (?:classification|misclassification)|misclassif\w+|(?:uber|lyft|doordash) drivers?|app-based (?:workers?|drivers?)|rideshare drivers?|delivery drivers?`,
    up: [String.raw`(?:gig|app-based|rideshare|delivery) (?:workers?|drivers?)(?:[’']?s? (?:rights|protections|benefits))?`],
    down: [String.raw`(?:worker )?misclassif\w+(?: of workers)?`],
    pro: [String.raw`\bgig (?:workers?|drivers?)\b${GAP}\b(?:deserve|need|should (?:get|have)|must (?:get|have))\b${GAP}\b(?:benefits|protections|rights|employee)`, String.raw`\b(?:employee|employment) (?:status|protections?|benefits) for (?:gig|app-based|rideshare|delivery) (?:workers?|drivers?)\b`, String.raw`\bclassif\w+ (?:gig|app-based|rideshare|delivery)\w* (?:workers?|drivers?) as employees\b`],
    con: [String.raw`\b(?:keep\w*|protect\w*|preserv\w*)\b${GAP}\bindependent contractor(?: status)?\b`] },
  medical_debt: { label: "Medical Debt", pos: "Cancel or limit medical debt, including keeping it off credit reports",
    terms: String.raw`medical debt|medical (?:bill|bills) (?:debt|collections?)|hospital debt|unpaid medical bills?`,
    up: [String.raw`medical debt(?: relief| protections?| forgiveness)?`],
    down: [String.raw`medical debt`],
    pro: [String.raw`\b(?:cancel\w*|erase\w*|forgiv\w+|wip\w+ out|clear\w*|remov\w+)\b${GAP}\bmedical debt\b`] },
  long_term_care: { label: "Long-Term Care", pos: "Expand and fund long-term care, including home care and nursing home staffing",
    terms: String.raw`long[- ]term care|nursing homes?|home and community[- ]based services|hcbs|home health care|home care|elder care`,
    up: [String.raw`(?:long[- ]term care|nursing home (?:staffing|care|standards)|home and community[- ]based services|hcbs|home care|home health care)(?: funding| services)?`],
    downCon: [String.raw`long[- ]term care(?: funding| services| benefits)?`, String.raw`home and community[- ]based services`, String.raw`hcbs`, String.raw`nursing home (?:minimum )?staffing (?:rule|standards?|mandate)`] },
  pandemic_preparedness: { label: "Pandemic Preparedness", pos: "Fund pandemic preparedness, including stockpiles, disease monitoring and early warning",
    terms: String.raw`pandemic (?:preparedness|prevention|response|planning)|prepar\w+ for (?:the next |another |future )?(?:pandemics?|outbreaks?)|(?:strategic national|medical) stockpiles?|disease surveillance|biosecurity|\bpahpa\b|next pandemic`,
    up: [String.raw`pandemic (?:preparedness|prevention|response)(?: funding)?`, String.raw`\bpahpa\b`, String.raw`(?:the )?strategic national stockpile`, String.raw`disease surveillance`],
    downCon: [String.raw`pandemic (?:preparedness|prevention)(?: funding)?`, String.raw`(?:the )?strategic national stockpile`],
    pro: [String.raw`\b(?:prepar\w+|ready)\b${GAP}\bfor (?:the next|another|future) (?:pandemic|outbreak)s?\b`] },
  institutional_homebuyers: { label: "Big Investors Buying Homes", pos: "Limit large investors from buying up single-family homes",
    terms: String.raw`institutional (?:investors?|homebuyers?)|(?:wall street|corporate|big|large|hedge fund|private equity) (?:investors?|landlords?|firms?|buyers?|homebuyers?)${GAP}\bhomes?\b|(?:investors?|landlords?) (?:buying|snapping)(?: up)?${GAP}\bhomes?\b|hedge fund control of american homes`,
    down: [String.raw`institutional (?:investors?|homebuyers?)(?: buying(?: up)? homes)?`, String.raw`(?:corporate|wall street|hedge fund) (?:landlords?|investors?)`],
    pro: [String.raw`\b(?:limit\w*|ban\w*|stop\w*|block\w*|restrict\w*|curb\w*|cap\w*|end\w*)\b${GAP}\b(?:institutional|corporate|wall street|large|big|hedge fund)\w* (?:investors?|landlords?|homebuyers?|owners?)\b`],
    con: [String.raw`\b(?:institutional|corporate|large|big) investors? (?:are |is )?(?:not|aren[’']t) (?:the )?(?:cause|problem)\b`, String.raw`\ballow\w*\b${GAP}\b(?:institutional|corporate|large) investors?\b`] },
  border_wall: { label: "Border Wall", pos: "Build and finish a physical wall or barrier along the southern border",
    terms: String.raw`border wall|wall (?:on|along|at) the (?:southern |southwest |u\.?s\.? )?border|southern border wall|border barriers?|border fence|finish the wall|build the wall`,
    downCon: [String.raw`(?:the )?(?:southern |southwest )?border (?:wall|barriers?|fence)(?: construction| funding)?`],
    pro: [String.raw`\b(?:build\w*|finish\w*|complet\w+|construct\w*|extend\w*|fund(?:s|ed)?|support\w*|back\w*|continu\w+)\b${GAP}\b(?:the |a )?(?:(?:southern |southwest )?border (?:wall|barriers?|fence)|wall)\b`],
    con: [String.raw`\bborder wall (?:is|was) (?:a )?(?:waste|wasteful|ineffective|useless)\b`] },
  sanctuary_cities: { label: "End Sanctuary Cities", pos: "End sanctuary policies and require local police and jails to cooperate with federal immigration agents",
    terms: String.raw`sanctuary (?:cit(?:y|ies)|jurisdictions?|polic(?:y|ies)|states?|counties)|ice detainers?|287\(g\)|local (?:police|law enforcement) (?:cooperat\w+|work\w*) with (?:ice|federal immigration)`,
    up: [String.raw`287\(g\)(?: agreements?| program)?`, String.raw`ice detainers?`],
    down: [String.raw`sanctuary (?:cit(?:y|ies)|jurisdictions?|polic(?:y|ies)|states?|counties)`],
    upCon: [String.raw`sanctuary (?:cit(?:y|ies)|jurisdictions?|polic(?:y|ies)|states?|counties)`],
    downCon: [String.raw`287\(g\)(?: agreements?| program)?`, String.raw`ice detainers?`] },
  e_verify: { label: "E-Verify", pos: "Require all employers to check workers’ legal status with E-Verify",
    terms: String.raw`e-?verify|employment verification|verify (?:work|employment) (?:status|eligibility)`,
    up: [String.raw`(?:mandatory |nationwide )?e-?verify`],
    downCon: [String.raw`(?:mandatory |nationwide )?e-?verify`],
    pro: [String.raw`\b(?:requir\w+|mandat\w+|expand\w*)\b${GAP}\be-?verify\b`, String.raw`\b(?:requir\w+|mandat\w+)\b${GAP}\b(?:employers?|businesses)\b${GAP}\b(?:verify|check)\b${GAP}\b(?:legal status|work eligibility|immigration status)\b`] },
  bail_reform: { label: "Cash Bail Reform", pos: "End or limit cash bail so release depends on risk, not money",
    terms: String.raw`cash bail|bail reform|money bail|no cash bail|bail (?:bond|system)|pretrial (?:detention|release)`,
    up: [String.raw`(?:the )?bail reform(?: act| law)?`],
    down: [String.raw`(?:the )?(?:cash|money) bail(?: system)?`],
    upCon: [String.raw`(?:the )?(?:cash|money) bail(?: system)?`],
    downCon: [String.raw`(?:the )?bail reform(?: act| law)?`],
    con: [String.raw`\bbail reform\b${GAP}\b(?:failed|failing|dangerous|backfired)\b`] },
  civil_asset_forfeiture: { label: "Civil Asset Forfeiture", pos: "End or restrict police taking property without a criminal conviction",
    terms: String.raw`civil (?:asset )?forfeiture|asset forfeiture|equitable sharing|policing for profit|end policing for profit act`,
    up: [String.raw`forfeiture reform`, String.raw`(?:the )?end policing for profit act`],
    down: [String.raw`(?:civil )?(?:asset )?forfeiture`, String.raw`equitable sharing`, String.raw`policing for profit`],
    upCon: [String.raw`(?:civil )?(?:asset )?forfeiture`],
    pro: [String.raw`\b(?:reform|restrict\w*|limit\w*|requir\w+)\b${GAP}\b(?:civil )?(?:asset )?forfeiture\b`],
    con: [String.raw`\bforfeiture\b${GAP}\b(?:is |are )?(?:a )?(?:vital|essential|important|valuable) tool\b`] },
  private_prisons: { label: "Private Prisons", pos: "End federal contracts with private prisons and detention centers",
    terms: String.raw`private (?:prisons?|detention (?:centers?|facilities)|jails?)|for-profit (?:prisons?|detention|jails?)|prison privatization|geo group|corecivic`,
    down: [String.raw`(?:private|for-profit) (?:prisons?|detention (?:centers?|facilities)|jails?)`, String.raw`prison privatization`],
    upCon: [String.raw`(?:private|for-profit) (?:prisons?|detention (?:centers?|facilities)|jails?)`],
    problems: [String.raw`profit(?:ing)? (?:off|from) (?:incarceration|detention|prisons?|immigrants)`] },
  ai_deepfakes_elections: { label: "AI Deepfakes in Elections", pos: "Ban or require labels on deceptive AI-made videos, audio and images in election ads",
    terms: String.raw`(?:political|election|campaign) deepfakes?|deepfakes?${GAP}\b(?:election|campaign|candidate|voter|ballot|political)\w*|\b(?:election|campaign|candidate|voter|ballot|political)\w*${GAP}\bdeepfakes?|deceptive (?:ai|artificial intelligence)|ai[- ]generated (?:political|campaign|election) (?:ads?|content|robocalls?)|ai (?:in|and) (?:elections?|political ads|campaign ads)`,
    down: [String.raw`(?:political|election) deepfakes?`, String.raw`deepfakes? (?:in|of) (?:elections?|candidates|campaigns?)`, String.raw`deceptive (?:ai|artificial intelligence)(?:[- ]generated)?(?: (?:content|ads?|videos?|robocalls?))?`],
    pro: [String.raw`\b(?:requir\w+|mandat\w+)\b${GAP}\b(?:disclos\w+|label\w*|watermark\w*)\b${GAP}\b(?:ai|deepfakes?)\b`, String.raw`\b(?:protect|safeguard|defend)\w*\b ?(?:our )?(?:elections?|democracy|voters)\b${GAP}\b(?:from|against)\b${GAP}\b(?:deceptive )?(?:ai|deepfakes?)\b`],
    con: [String.raw`\b(?:deepfake|ai) (?:bans?|laws?)\b${GAP}\b(?:violat\w+|unconstitutional|first amendment|chill\w*)\b`] },
  lobbying_revolving_door: { label: "Lobbying Revolving Door", pos: "Add longer waiting periods before lawmakers and senior officials can become lobbyists",
    terms: String.raw`revolving door|cooling[- ]off (?:period|rule)s?|lobbying ban|lobby(?:ing)? after (?:leaving|serving)|former (?:members of congress|lawmakers|officials) (?:becom\w+|turn\w*) (?:in)?to? ?lobbyists?|lobbyists? (?:ban|restrictions?)`,
    up: [String.raw`(?:a )?(?:lifetime|longer|stronger) (?:lobbying )?(?:ban|cooling[- ]off(?: period)?)`, String.raw`cooling[- ]off periods?`],
    down: [String.raw`(?:the )?revolving door`, String.raw`lobbying by former (?:members|lawmakers|officials)`],
    pro: [String.raw`\b(?:ban\w*|bar\w*|prohibit\w*|extend\w*|limit\w*|stop\w*)\b${GAP}\b(?:former )?(?:members of congress|lawmakers|congressmembers|officials|staff)\b${GAP}\b(?:becom\w+|work\w*|turn\w*) (?:as |into )?lobbyists?\b`, String.raw`\b(?:clos\w+|end\w*|shut\w*|slam\w*)\b${GAP}\brevolving door\b`],
    con: [String.raw`\brevolving door (?:is|isn[’']t) (?:not )?(?:a )?(?:problem|overblown)\b`] },
  pardon_power: { label: "Presidential Pardon Power", pos: "Put new limits on the president’s pardon power",
    terms: String.raw`pardon power|presidential pardons?|(?:mass|blanket|preemptive) pardons?|self-pardons?|pardon (?:abuse|reform|limits)|clemency power`,
    pro: [String.raw`\b(?:limit\w*|restrict\w*|curb\w*|constrain\w*|reform\w*|stop\w*|ban\w*|prohibit\w*|end\w*)\b${GAP}\b(?:the )?(?:presidential |president[’']?s? )?(?:pardons?|pardon power|self-pardons?)\b`, String.raw`\b(?:constitutional )?amendment${GAP}\bpardon\w*\b`],
    con: [String.raw`\b(?:defend\w*|protect\w*|uphold\w*|preserv\w*)\b${GAP}\b(?:the )?(?:presidential |president[’']?s? )?pardon power\b`, String.raw`\bpardon power (?:is|should be) (?:absolute|unlimited|broad)\b`] },
  government_shutdowns: { label: "Government Shutdowns", pos: "Pass a law that keeps the government funded automatically if Congress misses the deadline",
    terms: String.raw`government shutdowns?|(?:automatic|auto) continuing resolutions?|prevent government shutdowns act|shutdown (?:prevention|ban)`,
    up: [String.raw`(?:the )?(?:prevent|end) government shutdowns act`, String.raw`(?:automatic|auto) continuing resolutions?`],
    down: [String.raw`(?:future |all |any )(?:government )?shutdowns?`, String.raw`government shutdowns? (?:for good|forever|once and for all)`],
    downCon: [String.raw`(?:automatic|auto) continuing resolutions?`] },
  school_library_books: { label: "Let Boards Remove Library Books", pos: "Let parents and school boards review and remove school library books they find inappropriate",
    terms: String.raw`school librar(?:y|ies)|library books|book (?:bans?|removals?|challenges?|banning)|banned books|(?:obscene|explicit|inappropriate|pornographic) (?:books|materials)${GAP}\bschools?`,
    up: [String.raw`parental (?:review|oversight) of (?:school )?(?:library )?(?:books|materials)`],
    upCon: [String.raw`banned books?`, String.raw`(?:the |students[’']? )?freedom to read`],
    downCon: [String.raw`(?:school )?book (?:bans?|banning)`, String.raw`banned books?`],
    pro: [String.raw`\b(?:remov\w+|pull\w*|restrict\w*|review\w*|screen\w*)\b${GAP}\b(?:obscene|explicit|inappropriate|pornographic|sexually explicit|age-inappropriate)\w* (?:books?|materials?|content)\b${GAP}\b(?:school|librar)`],
    con: [String.raw`\bbook bans? (?:are|is)\b`] },
  school_safety: { label: "School Safety", pos: "Fund school safety, including building security, counselors and threat-assessment teams",
    terms: String.raw`school (?:safety|security|violence)|safe schools?|school (?:resource officers?|sros?|counselors?|threat assessments?)|stop school violence`,
    up: [String.raw`(?:school (?:safety|security)|school resource officers?|sros|school counselors?|school threat assessment\w*|stop school violence act)(?: funding| grants?)?`],
    downCon: [String.raw`school (?:safety|security)(?: funding| grants?)?`, String.raw`school resource officers?`, String.raw`(?:the )?stop school violence act`],
    pro: [String.raw`\b(?:need\w*|want\w*|add\w*|hire\w*|put\w*|more)\b${GAP}\b(?:school resource officers?|sros?|school counselors?)\b`, String.raw`\b(?:harden\w*|secur\w+)\b${GAP}\bschools?\b`, String.raw`\bkeep\w*\b ?(?:our )?(?:kids|children|students)\b ?safe (?:at|in) school\b`] },
  net_neutrality: { label: "Net Neutrality", pos: "Require internet providers to treat all lawful web traffic equally",
    terms: String.raw`net neutrality|open internet (?:order|rules?)|title II (?:classification|reclassification|regulation)|internet fast lanes?|paid prioriti\w+|save the internet act`,
    up: [String.raw`(?:the )?(?:net neutrality|open internet (?:order|rules?)|save the internet act)(?: rules?| protections?)?`],
    down: [String.raw`(?:paid prioriti\w+|internet fast lanes?|throttling)`],
    downCon: [String.raw`net neutrality(?: rules?| protections?)?`, String.raw`open internet (?:order|rules?)`, String.raw`title II (?:classification|regulation|rules)`],
    pro: [String.raw`\b(?:restor\w+|reinstat\w+|bring back)\b${GAP}\bnet neutrality\b`],
    con: [String.raw`\bnet neutrality (?:is |was )?(?:a )?(?:heavy-handed|government takeover|failed)\b`] },
  foreign_farmland_ownership: { label: "Foreign Farmland Ownership", pos: "Limit foreign governments and adversary-linked buyers from owning U.S. farmland",
    terms: String.raw`foreign (?:ownership|owned|purchases?|buyers?|investors?|adversar\w+|entities|governments?)${GAP}\b(?:farm\s?land|farms?|agricultural land|ag land)|(?:farm\s?land|agricultural land)${GAP}\bforeign\b|chinese[- ](?:owned|ownership|purchases?)${GAP}\b(?:farm\s?land|land)|\bafida\b`,
    down: [String.raw`foreign (?:ownership|purchases?|buying)(?: of)? (?:u\.?s\.? |american )?(?:farm\s?land|agricultural land|farms?)`, String.raw`chinese (?:ownership|purchases?)(?: of)? (?:u\.?s\.? |american )?(?:farm\s?land|agricultural land|land)`],
    pro: [String.raw`\bban\w*\b${GAP}\b(?:foreign|chinese)\w*${GAP}\b(?:farm\s?land|agricultural land)\b`, String.raw`\bprotect\w*\b ?(?:american |u\.?s\.? )?(?:farm\s?land|agricultural land)\b${GAP}\b(?:from|against)\b${GAP}\b(?:foreign|china|chinese|adversar\w+)\b`],
    con: [String.raw`\bforeign (?:investment|ownership)${GAP}\b(?:farm\s?land|agricultural land)\b${GAP}\b(?:is|are) (?:not )?(?:a )?(?:fine|welcome|no problem|overblown)\b`] },
  checks_balances: { label: "Congress as a Check on the Executive", pos: "Keep Congress and the courts as a real check on executive power, whoever is president",
    terms: String.raw`checks and balances|separation of powers|executive overreach|executive power|article I|power to declare war|constitutional authority`,
    pro: [String.raw`\bonly congress (?:has|holds) the (?:power|authority) to declare war\b`, String.raw`\b(?:doesn['’]t|does not) have the constitutional authority to declare war\b`],
    up: [String.raw`(?:our )?(?:system of )?checks and balances`, String.raw`(?:the )?separation of powers`, String.raw`(?:congress'?s? )?(?:article I|constitutional) (?:authority|powers?|role)`],
    down: [String.raw`executive overreach`, String.raw`(?:unchecked|unlimited|imperial) (?:executive |presidential )?power`],
    problems: [String.raw`executive overreach`, String.raw`abuses? of (?:executive |presidential )?power`],
    outcome: String.raw`(?:rule by|government by) executive order|(?:above|ignoring) the law` },
  war_powers: { label: "Congress and War Powers", grouping: true, children: ["iran_hostilities"], pos: "Require a vote of Congress before U.S. forces are committed to hostilities",
    terms: String.raw`war powers|authorization (?:for|of) (?:the )?use of military force|AUMF|declare war`,
    up: [String.raw`(?:the |congress'?s? )?war powers(?: resolution| act| authority)?`],
    pro: [String.raw`\bcongress\b[^.!?]{0,40}\b(?:must|should|has to)\b[^.!?]{0,30}\b(?:vote|authoriz\w+|approv\w+|declare)\b[^.!?]{0,40}\b(?:war|force|hostilities|strikes|troops)\b`, String.raw`\b(?:repeal\w{0,3}|sunset\w{0,3})\b${GAP}\b(?:the )?(?:2001|2002|outdated)? ?AUMFs?\b`],
    problems: [String.raw`unauthorized (?:wars?|strikes|hostilities)`] },
  judicial_check: { label: "Court Orders on the Executive", pos: "Let federal courts halt unlawful executive action, including nationwide",
    terms: String.raw`(?:nationwide|universal) injunctions?|judicial review|federal courts|independent judiciary`,
    up: [String.raw`(?:an )?independent judiciary`, String.raw`(?:the )?(?:federal )?courts'? (?:authority|power|role)`, String.raw`judicial review`, String.raw`(?:nationwide|universal) injunctions`],
    downCon: [String.raw`(?:nationwide|universal) injunctions`, String.raw`(?:rogue|activist) judges`],
    con: [String.raw`\bimpeach\w{0,3}\b${GAP}\b(?:federal )?judges\b`] },
  power_of_purse: { label: "Power of the Purse", pos: "Require the executive to spend what Congress appropriated instead of withholding or redirecting it",
    terms: String.raw`power of the purse|impoundment|appropriat\w+|withh(?:o|e)ld(?:ing)? (?:funds|funding)`,
    up: [String.raw`(?:congress'?s? )?power of the purse`, String.raw`(?:the )?impoundment control act`],
    down: [String.raw`(?:illegal |unlawful )?(?:impoundments?|withholding of (?:funds|funding))`],
    pro: [String.raw`\b(?:release\w{0,3}|spend\w{0,3})\b${GAP}\b(?:the )?(?:funds|funding|money) congress\b[^.!?]{0,20}\b(?:appropriated|approved|passed)\b`],
    problems: [String.raw`(?:illegal |unlawful )?impoundments?`, String.raw`(?:illegally )?withh(?:o|e)ld(?:ing)? (?:funds|funding)`] },
  congress_oversight: { label: "Congressional Oversight", pos: "Make the executive branch answer congressional subpoenas, document requests and testimony",
    terms: String.raw`oversight|subpoenas?|testimony|inspectors? general`,
    up: [String.raw`(?:congressional |rigorous |real )?oversight`, String.raw`(?:congressional )?subpoenas`, String.raw`inspectors? general`],
    pro: [String.raw`\bhold\w{0,3}\b${GAP}\b(?:the )?(?:administration|executive branch|agencies|officials)\b[^.!?]{0,20}\baccountable\b`],
    problems: [String.raw`(?:defied|ignored) (?:congressional )?subpoenas`, String.raw`stonewalling`] },
  state_standing: { label: "States Suing Washington", pos: "Let states take the federal government to court over federal enforcement choices that hit them",
    terms: String.raw`(?:sued|sue|suing|lawsuits? against) (?:the )?(?:federal government|biden administration|trump administration|washington)|state attorneys? general`,
    pro: [String.raw`\b(?:su(?:e|ed|ing)|tak\w{0,3} \w+ to court|fil\w{0,3} (?:a )?lawsuits?)\b${GAP}\b(?:against )?(?:the )?(?:federal government|biden administration|trump administration|washington|federal agencies|the (?:EPA|DHS|administration))\b`] },
  guard_authority: { label: "Who Commands the National Guard", pos: "Keep the National Guard under the governor unless the state consents to federal control",
    terms: String.raw`national guard|federaliz\w+`,
    pro: [String.raw`\b(?:keep\w{0,3}|protect\w{0,3}|preserv\w{0,3})\b[^.!?]{0,40}\bnational guard\b[^.!?]{0,40}\b(?:under (?:the )?governor|state control)\b`],
    down: [String.raw`federaliz\w+ (?:of )?(?:the )?(?:state'?s? )?national guard`],
    con: [String.raw`\bfederaliz\w{0,3}\b${GAP}\b(?:the )?national guard\b`] },
  states_federal_power: { label: "Whose Rule Governs: State or Federal", pos: "When federal and state rules cover the same subject, let the state’s choice stand",
    terms: String.raw`states'? rights|tenth amendment|10th amendment|federal overreach|preemption|federalism`,
    up: [String.raw`states'? rights`, String.raw`(?:the )?(?:tenth|10th) amendment`, String.raw`federalism`, String.raw`(?:state|local) control`],
    down: [String.raw`federal (?:overreach|preemption|mandates)`, String.raw`washington (?:mandates|overreach)`],
    problems: [String.raw`federal overreach`, String.raw`(?:unfunded )?federal mandates`] },
  civil_service_control: { label: "Control of the Civil Service", pos: "Let the President reclassify policy-influencing career jobs so those employees can be removed",
    terms: String.raw`civil service|schedule (?:F|policy/career)|federal (?:workers|employees|workforce)|deep state`,
    up: [String.raw`schedule (?:F|policy/career)`, String.raw`(?:accountability for|firing) (?:federal )?bureaucrats`],
    down: [String.raw`(?:the )?(?:deep state|unelected bureaucrats)`],
    upCon: [String.raw`(?:the )?civil service(?: protections)?`, String.raw`(?:federal|career) (?:workers|employees|civil servants)`],
    downCon: [String.raw`schedule (?:F|policy/career)`],
    protects: [String.raw`civil service protections`] },
};

// ─── DIRECTIONAL KEYS (vocab v2) ────────────────────────────────────────────
// The broad keys above that name a subject (ukraine_policy, iran_policy) or
// bundle several separate questions (israel_support, war_powers) cannot carry
// one clean support / oppose / mixed label. Each directional key below states a
// single proposition: "support" means for `pos`, "oppose" means for `against`,
// and "mixed" means the record backs part of the proposition and opposes part.
//
// `parent` names the broad key the directional key sits under. The broad keys
// stay in the vocabulary (marked `grouping: true`) so nothing that reads them
// breaks; they are not deleted in this pass.
//
// These keys are NOT in ISSUE_TOPIC_VOCAB, so the register sweep
// (SCORED_TOPICS) and NO_POLE_TOPICS are unchanged. Their scoring rules live
// in DIRECTIONAL_TOPIC_VOCAB below; the scorer adds them to TOPIC_RULES as an
// opt-in set (DIRECTIONAL_TOPICS). They are the shared key set the locked
// ground-truth records (db/stance-ground-truth-talarico-cost-of-living.json)
// are filed on.
export const DIRECTIONAL_ISSUE_KEYS = {
  ukraine_aid: { label: "Further U.S. Aid to Ukraine", parent: "ukraine_policy",
    pos: "Send further U.S. aid to Ukraine (supplemental appropriations, security and economic assistance)",
    against: "Send no further U.S. aid to Ukraine" },
  iran_hostilities: { label: "Congress Must Authorize Hostilities with Iran", parent: "war_powers", also: ["iran_policy"],
    pos: "Require Congress to authorize U.S. hostilities against Iran, and end hostilities it has not authorized",
    against: "Let the President commit U.S. forces to hostilities against Iran without a specific vote of Congress" },
  israel_military_aid: { label: "U.S. Military Support for Israel", parent: "israel_support", children: ["israel_offensive_arms", "israel_defensive_systems"],
    pos: "Keep providing U.S. military aid and arms sales to Israel, offensive and defensive alike",
    against: "Cut off or block U.S. military aid and arms sales to Israel" },
  israel_offensive_arms: { label: "Offensive Arms Sales to Israel", parent: "israel_military_aid",
    pos: "Keep approving U.S. sales and transfers of offensive weapons to Israel",
    against: "Block or condition U.S. sales and transfers of offensive weapons to Israel" },
  israel_defensive_systems: { label: "Defensive Systems for Israel", parent: "israel_military_aid",
    pos: "Keep funding and supplying Israel's missile-defense and other defensive systems (Iron Dome, David's Sling, Arrow)",
    against: "Cut or block U.S. funding and supply of Israel's defensive systems" },
};

/** Broad keys kept as parent / grouping keys for the directional keys. */
export const GROUPING_ISSUE_KEYS = Object.keys(ISSUE_TOPIC_VOCAB).filter((k) => ISSUE_TOPIC_VOCAB[k].grouping);

/** The directional children of a broad key (empty when it has none). */
export const directionalChildren = (key) =>
  Object.entries(DIRECTIONAL_ISSUE_KEYS).filter(([, v]) => v.parent === key || (v.also || []).includes(key)).map(([k]) => k);

// ─── DIRECTIONAL KEY RULES (vocab v2, phase8-v3 style) ──────────────────────
// Same spec fields and the same PRO / DOWN / REMEDY / REPEAL verb sets as the
// vocabulary above, plus one field the core already reads for healthcare_costs:
//   context   the sentence must also be ABOUT this subject (Ukraine / Iran /
//             Israel) for an explicit or implied statement to count, so a war
//             powers line about Yemen never reads on iran_hostilities.
// Polarity follows each key's `pos` / `against` line in DIRECTIONAL_ISSUE_KEYS.
// A mixed read is not written as a pattern: the engine returns "mixed" when a
// page carries equal weight on both sides (or as many outliers as consistent
// statements), exactly as for every other key.
// A carve-out ("would not affect the systems Israel uses to defend itself")
// states what the speaker is NOT opposing; it is not an affirmative
// commitment, so it stays a mention on every Israel key.
const NEG = String.raw`(?<!\b(?:not|never|no|n['’]t|won['’]t|don['’]t|didn['’]t|refuse to|refused to)\b(?:\s+\w+){0,3}\s+)`;
const UKRAINE_AID_OBJ = String.raw`(?:(?:further |more |additional |continued |new )?(?:military |security |economic |humanitarian |lethal |financial )?(?:aid|assistance|support|funding|money|weapons|arms|dollars|tax ?dollars|blank checks?|supplementals?|packages?) (?:to|for) ukraine|ukraine (?:aid|funding|supplementals?|security assistance|assistance|aid package)|(?:the )?(?:additional )?ukraine (?:security )?supplemental appropriations act)`;
const ISRAEL_ARMS_OBJ = String.raw`(?:(?:military |security |offensive |defensive )?(?:aid|assistance|funding|weapons|weaponry|arms|munitions|bombs) (?:to|for) israel|(?:(?:foreign )?military |arms |weapons? )?sales? (?:of (?:[^.!?]|\.\d){0,60}?)?to (?:the government of )?israel|(?:u\.?s\.? )?(?:military|security) (?:aid|assistance) (?:to|for) israel)`;
const OFFENSIVE_OBJ = String.raw`(?:(?:the )?(?:sale|transfer)s? of (?:[^.!?]|\.\d){0,60}?offensive (?:u\.?s\.? )?(?:weapons|weaponry|arms|munitions)(?: sales)? to (?:the government of )?israel|offensive (?:u\.?s\.? )?(?:weapons|weaponry|arms|munitions)(?: sales)? (?:to|for) israel|(?:2,000-pound |500-pound |precision-guided )?(?:bombs|munitions|JDAMs?|tank (?:rounds|shells)) (?:to|for) israel)`;
const DEFENSIVE_OBJ = String.raw`(?:(?:the )?iron dome|david['’]?s sling|(?:the )?arrow (?:\d )?(?:missile )?(?:defen[cs]e )?(?:system|program)s?|(?:israel['’]?s? )?(?:missile|rocket|air) defen[cs]es?(?: systems?| programs?)?(?: for israel)?|defensive (?:systems|weapons|aid|assistance)(?: (?:to|for) israel)?|(?:the )?systems israel uses to defend itself)`;
const IRAN_CTX = String.raw`iran\w*|tehran|islamic republic|IRGC|ayatollah`;
const ISRAEL_CTX = String.raw`israel\w*|IDF|iron dome|david['’]?s sling|gaza|netanyahu`;

export const DIRECTIONAL_TOPIC_VOCAB = {
  ukraine_aid: { label: DIRECTIONAL_ISSUE_KEYS.ukraine_aid.label,
    terms: String.raw`ukrain\w+|kyiv|zelensky`,
    context: String.raw`ukrain\w+|kyiv|zelensky`,
    up: [UKRAINE_AID_OBJ],
    pro: [String.raw`${NEG}\b(?:send\w{0,3}|provid\w{0,3}|approv\w{0,3}|vot\w{0,3} for|arm\w{0,3}|replenish\w{0,3})\b${GAP}\b${UKRAINE_AID_OBJ}`,
      String.raw`${NEG}\b(?:arm\w{0,3}|stand\w{0,3} (?:with|by))\b${GAP}\bukraine\b`],
    downCon: [UKRAINE_AID_OBJ],
    con: [String.raw`\b(?:don['’]t|do not|won['’]t|will not|shouldn['’]t|should not|refuse to|never)\b(?:\s+\w+){0,3}\s+\b(?:send|give|fund|approve|support|vote for)\b${GAP}\b${UKRAINE_AID_OBJ}`,
      String.raw`\b(?:no|not (?:one|another)) (?:more )?(?:dime|penny|cent|dollars?|money|blank checks?|aid)\b[^.!?]{0,30}\b(?:for|to) ukraine\b`,
      String.raw`\bvot\w{0,3} against\b${GAP}\b${UKRAINE_AID_OBJ}`],
    problems: [String.raw`(?:russia['’]?s?|putin['’]?s?) (?:war|invasion|aggression)(?: (?:in|on|against) ukraine)?`],
    protects: [UKRAINE_AID_OBJ] },
  iran_hostilities: { label: DIRECTIONAL_ISSUE_KEYS.iran_hostilities.label,
    terms: String.raw`(?:war|strikes?|hostilities|military (?:action|force)|attack)\b[^.!?]{0,40}\b(?:${IRAN_CTX})|(?:${IRAN_CTX})\b[^.!?]{0,40}\b(?:war|strikes?|hostilities|war powers)`,
    context: IRAN_CTX,
    up: [String.raw`(?:the |this |an? |my |our )?(?:iran )?war powers resolution`, String.raw`congress['’]?s? (?:constitutional )?(?:power|authority) to declare war`],
    down: [String.raw`(?:the )?(?:unauthorized|illegal|unconstitutional) (?:war|hostilities|strikes|military action)`],
    pro: [String.raw`\bcongress\b[^.!?]{0,40}\b(?:must|should|has to|alone (?:can|has)|has (?:the )?(?:sole )?(?:power|authority) to)\b[^.!?]{0,40}\b(?:vote|authoriz\w+|approv\w+|declare)\b[^.!?]{0,40}\b(?:war|force|hostilities|strikes|military action)\b`,
      String.raw`\b(?:remov\w{0,3}|withdraw\w{0,3}|end\w{0,3}|terminat\w{0,3})\b${GAP}\b(?:united states |u\.?s\.? |american )?(?:armed )?(?:forces|troops)\b[^.!?]{0,40}\bfrom\b[^.!?]{0,20}\b(?:unauthorized )?hostilities\b`,
      String.raw`\b(?:no|cannot|can['’]?t|must not|may not|shouldn['’]?t|should not)\b[^.!?]{0,40}\b(?:war|strikes?|attack|hostilities|military action)\b[^.!?]{0,60}\bwithout\b[^.!?]{0,20}\b(?:congress|congressional (?:approval|authorization)|a vote of congress)\b`],
    downCon: [String.raw`(?:the |this |an? )?(?:iran )?war powers resolution`],
    con: [String.raw`\b(?:president|commander[- ]in[- ]chief)\b[^.!?]{0,30}\b(?:does not need|doesn['’]t need|need not|has (?:the )?(?:full |every )?(?:authority|right) to)\b[^.!?]{0,40}\b(?:strike|attack|act|use force|authorization|congress)\b`,
      String.raw`\bwar powers resolution\b[^.!?]{0,40}\b(?:is |are )?unconstitutional\b`],
    problems: [String.raw`(?:an? |the )?(?:unauthorized|illegal|unconstitutional) (?:war|hostilities|strikes|military action)`] },
  israel_military_aid: { label: DIRECTIONAL_ISSUE_KEYS.israel_military_aid.label,
    terms: String.raw`israel\w*|iron dome|IDF`,
    context: ISRAEL_CTX,
    up: [ISRAEL_ARMS_OBJ, DEFENSIVE_OBJ, String.raw`(?:the )?(?:u\.?s\.?-israel )?memorandum of understanding`],
    downCon: [ISRAEL_ARMS_OBJ, OFFENSIVE_OBJ],
    con: [String.raw`\b(?:arms|weapons) embargo on israel\b`, String.raw`\bcondition\w{0,3}\b${GAP}\b(?:military |security )?(?:aid|assistance|arms sales) (?:to|for) israel\b`,
      String.raw`\b(?:joint )?resolutions? of disapproval\b[^.!?]{0,80}\bisrael\b`, String.raw`\bcongressional disapproval of the proposed foreign military sale to (?:the government of )?israel\b`],
    protects: [ISRAEL_ARMS_OBJ] },
  israel_offensive_arms: { label: DIRECTIONAL_ISSUE_KEYS.israel_offensive_arms.label,
    terms: String.raw`offensive (?:weapons|weaponry|arms)|arms sales?|bombs|munitions|israel\w*`,
    context: ISRAEL_CTX,
    up: [OFFENSIVE_OBJ],
    downCon: [OFFENSIVE_OBJ],
    con: [String.raw`\b(?:arms|weapons) embargo on israel\b`, String.raw`\bcondition\w{0,3}\b${GAP}\b(?:offensive )?(?:weapons|arms)(?: sales)? (?:to|for) israel\b`,
      String.raw`\bresolutions? of disapproval\b[^.!?]{0,80}\boffensive\b`],
    protects: [OFFENSIVE_OBJ] },
  israel_defensive_systems: { label: DIRECTIONAL_ISSUE_KEYS.israel_defensive_systems.label,
    terms: String.raw`iron dome|david['’]?s sling|missile defen[cs]e|defensive (?:systems|weapons|aid)|defend itself`,
    context: ISRAEL_CTX,
    up: [DEFENSIVE_OBJ],
    pro: [String.raw`${NEG}\b(?:replenish\w{0,3}|resuppl\w{0,3}|supply\w{0,3}|supplie[sd])\b${GAP}\b${DEFENSIVE_OBJ}`],
    downCon: [DEFENSIVE_OBJ],
    protects: [DEFENSIVE_OBJ] },
};

const strip = (s) => String(s || "").replace(/^[^\p{L}\p{N}]+/u, "").trim();

/** Reader-facing label per issue key (vocabulary keys, the two core topics, the directional keys). */
export const ISSUE_TOPIC_LABELS = Object.fromEntries([
  ["cost_living", "Tackle the Cost of Living"],
  ["healthcare_costs", "Lower Healthcare Costs"],
  ...Object.entries(ISSUE_TOPIC_VOCAB).map(([k, v]) => [k, strip(v.label)]),
  ...Object.entries(DIRECTIONAL_ISSUE_KEYS).map(([k, v]) => [k, v.label]),
]);

const re = (src) => (src ? new RegExp(src, "i") : null);
const anyOf = (parts) => { const p = parts.filter(Boolean); return p.length ? p.join("|") : null; };

/** Compile one spec into the TOPIC_RULES shape the scorer reads. */
export function compileTopicRules(spec) {
  const support = anyOf([act(PRO, spec.up), act(DOWN, spec.down), ...(spec.pro || [])]);
  const oppose = anyOf([act(PRO, spec.upCon), act(DOWN, spec.downCon), ...(spec.con || [])]);
  return {
    mention: re(String.raw`\b(?:${spec.terms})\b`),
    // A rule that can never match: the topic has no explicit form on that side.
    support: re(support) || /(?!)/,
    oppose: re(oppose) || /(?!)/,
    implySupport: re(act(REMEDY, spec.problems)) || /(?!)/,
    implyOppose: re(act(REPEAL, spec.protects)) || /(?!)/,
    outcome: re(spec.outcome ? String.raw`\b(?:${spec.outcome})` : null),
    // R21c (2026-11-26): the things a side wants kept or expanded (the objects of
    // its pro verbs). Criticising one as a policy reads the other side.
    objSupport: re(spec.up && spec.up.length ? String.raw`\b${alt(spec.up)}\b` : null),
    objOppose: re(spec.upCon && spec.upCon.length ? String.raw`\b${alt(spec.upCon)}\b` : null),
    // polarity-v1 (see POLARITY FRAMES): present only on the keys that define them.
    ...(spec.frameSupport ? { frameSupport: re(anyOf(spec.frameSupport)) } : {}),
    ...(spec.frameOppose ? { frameOppose: re(anyOf(spec.frameOppose)) } : {}),
    ...(spec.vetoSupport ? { vetoSupport: re(anyOf(spec.vetoSupport)) } : {}),
    ...(spec.vetoOppose ? { vetoOppose: re(anyOf(spec.vetoOppose)) } : {}),
    // LINKED OPPOSE (oppose-gt-rules): present only on the keys that define it.
    ...(spec.linkedCon && spec.linkedObj ? { linkedOppose: re(anyOf(spec.linkedCon)), linkedObject: re(anyOf(spec.linkedObj)) } : {}),
  };
}

/** TOPIC_RULES for the directional keys (adds the per-key `context` check). */
// A support read may not start right after a down verb or a negation, so
// "cut funding for Iron Dome" and "voted against aid to Ukraine" read as
// oppose instead of matching both sides (and falling back to a mention).
const SUPPORT_GUARD = String.raw`(?<!\b(?:${DOWN}|not|never|no|n['’]t|won['’]t|don['’]t|refuse to)\s+(?:[\w'’$.,-]+\s+){0,2})`;
export function buildDirectionalTopicRules(vocab = DIRECTIONAL_TOPIC_VOCAB) {
  return Object.fromEntries(Object.entries(vocab).map(([k, spec]) => {
    const rules = compileTopicRules(spec);
    return [k, {
      ...rules,
      support: new RegExp(`${SUPPORT_GUARD}(?:${rules.support.source})`, "i"),
      ...(spec.context ? { context: re(String.raw`\b(?:${spec.context})\b`) } : {}),
    }];
  }));
}

/** TOPIC_RULES for every vocabulary key. */
export function buildTopicRules(vocab = ISSUE_TOPIC_VOCAB) {
  return Object.fromEntries(Object.entries(vocab).map(([k, spec]) => [k, compileTopicRules(spec)]));
}
