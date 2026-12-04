// ─────────────────────────────────────────────────────────────────────────────
// state-bill-topic-rules.mjs — the reviewed rules that file a STATE bill under
// an issue key (display only; read by scripts/gen-state-bill-topics.mjs)
// ─────────────────────────────────────────────────────────────────────────────
// HOW A BILL IS TAGGED. Deterministic and auditable, strong matches only:
//   1. NEVER: a title on the never-tag list (budgets, honorary resolutions,
//      technical corrections, …) gets no key at all, whatever else it says.
//   2. TITLE: each rule is one specific phrase for one existing issue key. A
//      single generic word ("tax", "energy", "school") is never enough on its own.
//   3. SUBJECTS CONFIRM, THEY NEVER TAG ALONE: Open States subject terms vary a
//      lot by state (some states attach a long, loose list to every bill), so a
//      term on the exact-match list below is recorded as a second reason for a
//      key a title rule already chose, and adds no key by itself.
//   4. TOO MANY TOPICS: a title that matches more than MAX_KEYS keys is a
//      multi-subject omnibus; it is left untagged rather than filed everywhere.
// No match → no key. A topic says what a bill is about, never a side; the
// direction keys (gun_rights / gun_safety, pro_life / pro_choice) are picked by
// what the bill's subject IS (carry permits vs. background checks), not by a
// guess at which way it cuts.
//
// EVERY KEY IS AN EXISTING ISSUE_MAP KEY WITH ONE PARENT AMONG THE THIRTEEN
// CORE FAMILIES (CORE_NATIONAL_ISSUES in alignment-tool.js), so it takes that
// family's colours. assertRulesValid() fails the generator on any other key.
export const RULES_VERSION = "state-topic-rules-v3";

// 1. Never tag (checked first, over the title).
export const NEVER = [
  /\bgeneral (government )?appropriations?\b/i, /\b(state )?budget bill\b/i, /\bsupplemental (budget|appropriations?)\b/i,
  /\b(honou?ring|commending|congratulat\w*|recogniz\w*|memoriali[sz]\w*|in memory of|mourning|celebrat\w*)\b/i,
  /\bsuspending (the )?(uniform |joint )?rules\b/i, /\buniform rules\b/i, /\bconfirm(ing|ation of) (the )?appointments?\b/i,
  /\btechnical (corrections?|amendments?)\b/i, /\brevisor'?s bill\b/i, /\bcodification\b/i,
  /\b(designat\w+|naming) (the )?(state |official )\w+/i, /\b(day|week|month) (in|of) /i,
  /^\s*(a |an )?(joint |concurrent )?resolution (relating to|for) (the )?(rules|adjournment)\b/i,
];

// 2. Title rules: [id, key, phrase, optional exclusion].
export const TITLE_RULES = [
  // Climate, Energy & Land
  ["water-rights", "water", /\bwater (rights?|use|conservation|quality|study|plan(ning)?|management|well|wells|resources?|district)\b|\bground ?water\b|\bsurface (and ground )?water\b|\binstream flow\b|\bbeneficial use\b|\bstate engineer\b|\bdrought\b/i],
  ["water-projects", "water_storage", /\bomnibus water bill\b|\bwater (storage|projects?|infrastructure|development|systems? (construction|loan))\b|\breservoirs?\b|\bdams?\b(?! ?ag)|\bwastewater\b|\bdrinking water\b/i],
  ["permits", "permitting_reform", /\bfast[- ]track permit|\bpermit(ting)? (reform|streamlin\w*|timelines?|deadlines?|process(ing)? times?)\b|\bshot clock\b/i],
  ["oil-gas-coal", "energy_production", /\b(oil|natural gas|coal|uranium|crude|petroleum)\b|\bsevera?nce tax\b|\bmineral (production|royalt\w*|leas\w*)\b|\bfracking\b|\bhydraulic fracturing\b|\bpipelines?\b/i, /\bcoal ash\b/i],
  ["grid", "enviro_energy", /\b(energy|electric(al|ity)?|power) (transmission|grid|generation|utilit\w+|rates?|reliability)\b|\btransmission lines?\b|\bnuclear (energy|power|reactor|facilit\w*)\b|\bsmall modular reactors?\b|\bpublic utilit\w+ (commission|rates?)\b/i],
  ["clean-energy", "climate_action", /\b(solar|wind) (energy|power|farms?|facilit\w*|turbines?)\b|\brenewable (energy|portfolio)\b|\bcarbon (capture|sequestration|dioxide|emissions?|tax)\b|\bgreenhouse gas\b|\bclimate change\b|\belectric vehicles?\b/i],
  ["datacenter", "datacenter_growth", /\bdata cent(er|re)s?\b|\bartificial intelligence (infrastructure|facilit\w*)\b/i],
  ["public-lands", "lands_keep_public", /\bpublic lands?\b|\bstate (trust )?lands?\b|\bfederal lands?\b|\bstate parks?\b|\bnational (forest|monument)s?\b/i, /\boffice of state lands\b/i],
  ["property-rights", "property_rights", /\beminent domain\b|\bcondemnation\b|\bprivate property rights?\b|\bproperty owners?'? rights?\b|\btakings?\b(?= of private)|\bannexation\b/i],
  ["mines", "mine_cleanup", /\babandoned mines?\b|\bmine (reclamation|cleanup)\b|\bmining waste\b/i],
  ["disaster", "disaster_resilience", /\bwildfires?\b|\bdisaster (relief|recovery|preparedness|resilience)\b|\bflood (control|mitigation|insurance)\b|\bemergency management\b/i],
  ["tribal", "tribal_consultation", /\btrib(al|es) (consultation|sovereignty|nations?|lands?|governments?)\b|\bindian child welfare\b/i],
  // Economy, Cost of Living & Infrastructure
  ["property-tax", "prop_tax", /\bproperty tax(es|ation)?\b|\bhomestead (exemptions?|credits?)\b|\bmill levy\b|\bassessed valuation\b|\bhomeowner tax\b|\bad valorem\b/i],
  ["housing", "housing", /\baffordable housing\b|\bhousing (affordability|authorit\w*|supply|development|trust fund|assistance)\b|\b(landlord|tenant)s?\b|\brent(al)? (control|assistance|housing)\b|\beviction\b|\baccessory dwelling\b|\bzoning\b/i],
  ["homeless", "homeless", /\bhomeless(ness)?\b|\bunhoused\b/i],
  ["child-care", "child_care", /\bchild ?care (centers?|facilit\w*|providers?|assistance|subsid\w*|licens\w*|workforce|access)\b|\bearly childhood\b|\bday ?care\b/i, /\bsex offenders?\b/i],
  ["paid-leave", "paid_leave", /\bpaid (family|medical|sick) leave\b|\bfamily and medical leave\b/i],
  ["tif", "dev_district_finance", /\btax increment (financing|districts?)\b|\bdevelopment districts?\b|\bstadium (financing|district)\b/i],
  ["broadband", "broadband", /\bbroadband\b|\bhigh[- ]speed internet\b/i],
  ["roads", "infrastructure", /\b(highways?|roads?|bridges?) (funding|construction|maintenance|improvements?|projects?)\b|\bdepartment of transportation\b|\bfuel tax\b|\bgas tax\b/i],
  ["transit", "transit", /\bpublic transit\b|\btransit (authorit\w*|district|system)\b|\bpassenger rail\b|\bcommuter rail\b/i],
  ["crypto", "crypto_cbdc", /\bcrypto(currenc\w*)?\b|\bvirtual currenc\w*\b|\bdigital (assets?|currenc\w*)\b|\bstable ?tokens?\b|\bblockchain\b|\bcentral bank digital\b/i],
  ["gold", "sound_money", /\bprecious metals?\b|\bgold and silver\b|\bbullion\b/i],
  ["wages", "econ_workers", /\bminimum wage\b|\bcollective bargaining\b|\blabor unions?\b|\bright[- ]to[- ]work\b|\bworkers'? compensation\b|\bunemployment (insurance|compensation|benefits)\b|\bprevailing wage\b/i],
  ["farms", "rural_ag", /\bagricultur(e|al) (land|producers?|operations?|commodit\w*)\b|\bfarm(s|land|ers)?\b|\branch(es|ers|ing)?\b|\blivestock\b|\bbrand inspection\b|\bcrop\b/i],
  // Spending & taxes
  ["income-tax", "lower_taxes", /\bincome tax\b|\bcorporate (income |franchise )?tax\b|\bsales (and use )?tax (rate|reduction|cut|exemption)s?\b/i],
  // Healthcare
  ["medicaid", "healthcare", /\bmedicaid\b|\bhealth (insurance|coverage)\b|\bchildren'?s health insurance\b/i, /\bwork requirements?\b/i],
  ["work-req", "safety_net_work_requirements", /\b(medicaid|snap|food stamp|public assistance)\b.*\bwork requirements?\b|\bwork requirements?\b.*\b(medicaid|snap|public assistance)\b/i],
  ["mental", "health_mental", /\bmental health\b|\bbehavioral health\b|\bsubstance (use|abuse) (disorder|treatment)\b|\bsuicide prevention\b|\baddiction\b|\bopioid\b/i],
  ["rural-health", "health_rural", /\brural (health|hospitals?)\b|\bcritical access hospitals?\b/i],
  ["drug-prices", "health_drug_prices", /\bprescription drugs?\b|\bdrug pric\w+\b|\bpharmacy benefit managers?\b|\binsulin\b/i],
  ["tobacco", "tobacco_nicotine", /\btobacco\b|\bnicotine\b|\bvap(e|es|ing|or)\b|\be-cigarettes?\b/i],
  ["med-freedom", "medical_freedom", /\bvaccin\w+ (mandates?|exemptions?|requirements?)\b|\bmedical freedom\b|\bright to try\b|\bivermectin\b/i],
  // Abortion
  ["abortion", "pro_life", /\babortions?\b|\bunborn\b|\bpregnancy (resource )?centers?\b|\bfetal heartbeat\b|\bchemical abortion\b/i],
  // Guns
  ["gun-carry", "gun_rights", /\bsecond amendment\b|\bconcealed (carry|weapons?|firearms?)\b|\bpermitless carry\b|\bconstitutional carry\b|\bfirearms? (freedom|rights|protection)\b|\bgun[- ]free zones?\b/i],
  ["gun-safety", "gun_safety", /\bred flag\b|\bextreme risk protection\b|\b(universal )?background checks?\b(?=.*\b(firearm|gun)s?\b)|\bassault weapons?\b|\bsafe storage of firearms?\b|\bghost guns?\b|\bwaiting period\b(?=.*\b(firearm|gun)s?\b)/i],
  // Crime & public safety
  ["police", "back_police", /\b(law enforcement|peace) officers?\b|\bpolice (officers?|departments?|training|funding)\b|\bsheriffs?\b/i, /\belection\b/i],
  ["sentencing", "tough_on_crime", /\b(mandatory minimum|sentencing enhancement|habitual offender)s?\b|\bfentanyl (trafficking|delivery|homicide)\b|\bdrug trafficking\b/i],
  ["justice-reform", "justice_reform", /\bexpunge?ment\b|\brecord seal\w*\b|\bbail reform\b|\bcriminal justice reform\b|\breentry\b|\bcivil asset forfeiture\b/i],
  ["cannabis", "cannabis_reform", /\bcannabis\b|\bmarijuana\b|\bhemp\b|\bthc\b/i],
  // Immigration
  ["immig", "border_security", /\billegal (immigra\w+|aliens?)\b|\bimmigration (enforcement|status)\b|\bsanctuary (cit(y|ies)|jurisdictions?|policies)\b|\b287\(g\)/i],
  // Elections
  ["voter-id", "voter_id", /\bvoter (id|identification)\b|\bproof of citizenship\b/i],
  ["elections", "election_security", /\belection(s)? (code|integrity|security|audits?|equipment|offenses?|officials?|documents?|recounts?)\b|\bhand count\w*\b|\brecounts?\b|\bballots?\b|\bvoter (registration|rolls?|list)\b|\babsentee\b|\bmail[- ]in voting\b|\bfalsifying election\b|\belection\w*\b.*\bviolations?\b/i],
  ["redistricting", "redistricting_gerrymandering", /\bredistricting\b|\breapportionment\b|\bgerrymander\w*\b/i],
  // Checks, balances & government reform
  ["transparency", "gov_transparency", /\bpublic records?\b|\bopen meetings?\b|\bethics (commission|disclosure|code)\b|\bconflicts? of interest\b|\bfinancial disclosure\b|\blobby(ist|ing)\b/i],
  ["campaign-finance", "campaign_finance", /\bcampaign (finance|contributions?|spending)\b|\bpolitical action committees?\b|\bdark money\b/i],
  ["term-limits", "term_limits", /\bterm limits?\b/i],
  ["guard", "guard_authority", /\bnational guard\b|\bstate guard\b/i],
  ["state-fed", "states_federal_power", /\bconvention of (the )?states\b|\bstate sovereignty\b|\bfederal (overreach|mandates?)\b|\bnullif\w+\b|\btenth amendment\b/i],
  // Education & parental rights
  ["school-choice", "school_choice", /\bschool choice\b|\beducation savings accounts?\b|\bscholarship (program|accounts?|tax credits?)\b|\bcharter schools?\b|\bvouchers?\b|\bhomeschool\w*\b|\bopen enrollment\b/i],
  ["parental", "edu_parental", /\bparental rights\b|\bparents'? rights\b|\bsexually explicit materials? in (school |public )?libraries\b|\bcurriculum transparency\b/i],
  ["public-schools", "public_schools", /\b(k-12|public school|school district|school finance|school funding|teacher pay|teacher salar\w+|school facilit\w*|school safety|literacy|reading program)\b/i, /\bcharter\b|\bscholarship\b/i],
  ["college", "edu_college_cost", /\btuition\b|\bcommunity colleges?\b|\b(state )?universit(y|ies) (funding|tuition)\b|\bhigher education (funding|affordability)\b|\btrade schools?\b|\bworkforce (training|development) (grants?|programs?)\b/i],
  // Civil rights, culture
  ["religion", "religious_liberty", /\breligious (freedom|liberty|exemptions?)\b|\bfree exercise\b|\bten commandments\b|\bschool chaplains?\b/i],
  ["speech", "free_speech", /\bfree speech\b|\bfirst amendment\b|\bfreedom of (speech|expression)\b|\bcampus speech\b|\bpersonal expression\b/i],
  ["lgbtq", "lgbtq_rights", /\btransgender\b|\bgender (identity|transition|affirming|reassignment)\b|\bsex(ual)? orientation\b|\bdrag (shows?|performances?)\b|\bwhat is a woman\b|\bbiological sex\b|\bwomen'?s sports\b|\bfairness in women\b/i],
  ["dei", "end_dei", /\bdiversity,? equity,? (and )?inclusion\b|\bDEI\b/],
  ["privacy", "privacy_rights", /\bdata privacy\b|\bconsumer (data|privacy)\b|\bpersonal (data|information) protection\b|\bfacial recognition\b|\bsurveillance\b|\bsocial media\b.*\bminors?\b|\bage verification\b/i],
  // Foreign / veterans
  ["veterans", "veterans", /\bveterans?\b/i],
];

// 3. Open States subject terms, exact (case-insensitive) match only.
export const SUBJECT_TERMS = {
  "water": ["water", "water rights", "water resources", "water quality", "groundwater"],
  "water_storage": ["water infrastructure", "water projects", "dams"],
  "energy_production": ["oil and gas", "oil & gas", "coal", "mining and minerals"],
  "prop_tax": ["property tax", "property taxes", "taxation--property"],
  "pro_life": ["abortion"],
  "gun_rights": ["firearms", "guns", "weapons"],
  "election_security": ["elections", "election", "voting"],
  "cannabis_reform": ["marijuana", "cannabis", "cannabis/marijuana"],
  "public_schools": ["education, elementary & secondary", "k-12 education", "public schools"],
  "edu_college_cost": ["higher education", "education, higher"],
  "health_mental": ["mental health"],
  "healthcare": ["medicaid", "health insurance"],
  "housing": ["housing", "housing and property"],
  "veterans": ["veterans", "military and veterans' affairs"],
  "immig_legal": ["immigration"],
  "broadband": ["broadband", "telecommunications"],
  "back_police": ["law enforcement", "police"],
  "permitting_reform": ["permits"],
};

export const MAX_KEYS = 3;
const norm = (s) => String(s == null ? "" : s).trim();
/** { keys, why } — why: key → the rule ids / subject terms that matched. */
export function tagStateBill({ title, subjects } = {}) {
  const t = norm(title);
  const why = {};
  const hit = (k, r) => { (why[k] ||= []).includes(r) || why[k].push(r); };
  // TITLE MATCHES USE THE LEADING CLAUSE on a multi-clause act. A short
  // title ("Fast Track Permits Act.") or a structured local title
  // ("Damascus, City of; ad valorem tax; provide homestead exemption") is
  // matched in full. An "An Act relating to X; relating to Y; relating to
  // opioid" bill is tagged only on the text before the first semicolon, so
  // a word deep in a later clause never files the bill under that topic.
  // The never-tag list and a rule's exclusion still read the whole title.
  const lead = (() => {
    const multi = /;\s*relating to\b/i.test(t) || (/^\s*(an act|a bill)\b/i.test(t) && t.includes(";"));
    if (!multi) return t;
    const i = t.indexOf(";");
    return i >= 0 ? t.slice(0, i) : t;
  })();
  if (!t || NEVER.some((re) => re.test(t))) return { keys: [], why: {}, never: !!t };
  for (const [id, key, re, not] of TITLE_RULES) if (re.test(lead) && !(not && not.test(t))) hit(key, `title:${id}`);
  const terms = (subjects || []).map((s) => norm(s).toLowerCase()).filter(Boolean);
  for (const [key, list] of Object.entries(SUBJECT_TERMS)) for (const term of terms) if (why[key] && list.includes(term)) hit(key, `subject:${term}`);
  // A Medicaid work-requirement bill is that, not a coverage expansion.
  if (why.safety_net_work_requirements) delete why.healthcare;
  const keys = Object.keys(why).sort();
  if (keys.length > MAX_KEYS) return { keys: [], why: {}, omnibus: keys };
  return { keys, why };
}

/** Every key must be one CORE_NATIONAL_ISSUES child (so it has one family and its colours). */
export function coreKeysFrom(alignmentSrc) {
  const i = alignmentSrc.indexOf("var CORE_NATIONAL_ISSUES = [");
  const blk = alignmentSrc.slice(i, alignmentSrc.indexOf("];", i));
  const keys = new Set();
  for (const m of blk.matchAll(/keys:\s*\[([^\]]*)\]/g)) for (const k of m[1].matchAll(/'([a-z0-9_]+)'/g)) keys.add(k[1]);
  return keys;
}
export function ruleKeys() {
  return new Set([...TITLE_RULES.map((r) => r[1]), ...Object.keys(SUBJECT_TERMS)]);
}
export function assertRulesValid(alignmentSrc) {
  const core = coreKeysFrom(alignmentSrc);
  const bad = [...ruleKeys()].filter((k) => !core.has(k));
  if (!core.size || bad.length) throw new Error(`state topic rules use keys outside the 13 core families: ${bad.join(", ") || "(no core keys read)"}`);
  return true;
}
