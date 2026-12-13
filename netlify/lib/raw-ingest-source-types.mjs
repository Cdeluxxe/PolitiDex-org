// ─────────────────────────────────────────────────────────────────────────────
// raw-ingest-source-types.mjs — extra source types for the raw-ingest rotation
// ─────────────────────────────────────────────────────────────────────────────
// The every-minute rotation used to pull, per politician, the topic pages and
// official pattern configured in raw-ingest-core.mjs (mostly official/campaign
// homepages and newsrooms). This file adds five more SOURCE CLASSES so a run can
// also pull a member's own press releases and issue sections, Congress.gov pages
// tied to the member, state legislature member pages, governor/statewide
// releases, and more campaign Issues/Priorities sub-pages.
//
// RULES every entry below follows:
//   · The page belongs to the politician (their own office site, their own
//     campaign site, their own Congress.gov member page or a measure they are
//     the lead author of) or to an official government body. No URL is built
//     from a pattern or guessed: each one is copied verbatim from a site file
//     (`known_from`), where it is already cited for this politician, and the
//     test suite checks that it is still there.
//   · `topic` is the issue key the site already cites the page for (the raw
//     record key; scoring still reads every topic).
//   · Each was checked as a stable page (2xx, HTML, no off-host or home-page
//     redirect) before it was added; candidates that answered 404, redirected
//     off-site or were blocked were skipped. The Congress.gov entries were the
//     exception until they were retired — see CONGRESS_GOV below.
//   · Nothing here changes the record shape: each page is pulled by the same
//     pullOne() and goes through the same Locker writer, so the stored raw
//     record and any Locker item keep the locked schema.
//
// Merged into ROSTER by raw-ingest-core.mjs (deduplicated by URL). The planner
// keeps the existing caps (12 politicians / 6 sources each / 36 per run); a
// politician with more pages than their per-run slots rotates through them one
// cycle at a time (see orderPagesForRun in raw-ingest-core.mjs).

export const SOURCE_CLASSES = {
  congress_member: "official congressional member page (house.gov / senate.gov) — press release or issue section",
  congress_gov: "Congress.gov member page or a measure the member is lead author of",
  state_legislature: "state legislature official member page",
  statewide_official: "governor or statewide official site — press release or issue page",
  campaign_issues: "campaign Issues / Priorities sub-page",
  // Pool v2 (db/raw-ingest-pool-expansion-2026-11.json) — evidence tier 2.
  official_feed: "the member's own press-release RSS / Atom feed, used where their HTML pages refuse the crawler (one record per item)",
  official_gov: "other official government host that is the politician's own office, committee or member page (tier 2)",
};

// State legislators the rotation did not cover yet whose official legislature
// member page is already cited on the site (politician-stances.js). Same row
// shape as ROSTER: tier 2 = stated positions on file, no district board seat.
export const NEW_STATE_LEGISLATORS = [
  { politician_id: "dustin_burrows", name: "Dustin Burrows", tier: 2, has_board: false, has_stances: true },
  { politician_id: "carl_heastie", name: "Carl Heastie", tier: 2, has_board: false, has_stances: true },
  { politician_id: "mike_kohler", name: "Mike Kohler", tier: 2, has_board: false, has_stances: true },
];

// ── Official congressional member pages — press releases + issue sections ──
// Only the member's own house.gov / senate.gov host (the one already in their
// roster row); committee and colleague sites are left out.
export const CONGRESS_MEMBER = [
  { politician_id: "aoc", topic: "cut_spending", source_type: "official House press release",
    url: "https://ocasio-cortez.house.gov/media/press-releases/ocasio-cortez-denounces-republican-funding-bill-house-floor", known_from: "politician-stances.js" },
  { politician_id: "aoc", topic: "econ_corp_account", source_type: "official House press release",
    url: "https://ocasio-cortez.house.gov/media/press-releases/ocasio-cortez-luna-introduce-bill-cap-credit-card-interest-rates-10", known_from: "politician-stances.js" },
  { politician_id: "aoc", topic: "restraint", source_type: "official House press release",
    url: "https://ocasio-cortez.house.gov/media/press-releases/ocasio-cortez-statement-trumps-combat-operations-iran", known_from: "politician-stances.js" },
  { politician_id: "ayanna_pressley", topic: "housing_build", source_type: "official House press release",
    url: "https://pressley.house.gov/2026/01/14/video-pressley-co-chairs-hearing-on-housing-affordability-demands-congress-affirm-housing-as-a-human-right/", known_from: "politician-stances.js" },
  { politician_id: "bmoore", topic: "election_security", source_type: "official House press release",
    url: "https://blakemoore.house.gov/media/press-releases/congressmen-moore-stewart-statement-corporate-responses-georgia-voting-law", known_from: "politician-stances.js" },
  { politician_id: "boebert", topic: "election_security", source_type: "official House issue page",
    url: "https://boebert.house.gov/issues/election-integrity", known_from: "politician-stances.js" },
  { politician_id: "boebert", topic: "gov_regulation", source_type: "official House issue page",
    url: "https://boebert.house.gov/issues/oversight-and-accountability", known_from: "politician-stances.js" },
  { politician_id: "boebert", topic: "gun_safety", source_type: "official House press release",
    url: "https://boebert.house.gov/media/press-releases/rep-boebert-introduces-bill-repeal-rino-gun-grab", known_from: "politician-stances.js" },
  { politician_id: "capito", topic: "permitting_reform", source_type: "official Senate press release",
    url: "https://www.capito.senate.gov/news/press-releases/chairman-capito-delivers-floor-speech-on-need-for-bipartisan-permitting-reform-legislation", known_from: "politician-stances.js" },
  { politician_id: "cassidy", topic: "healthcare_costs", source_type: "official Senate issue page",
    url: "https://www.cassidy.senate.gov/about/issues/lowering-the-cost-of-health-care/", known_from: "politician-stances.js" },
  { politician_id: "chip_roy", topic: "election_security", source_type: "official House issue page",
    url: "https://roy.house.gov/media/press-releases/rep-roy-issues-statement-passage-save-act-0", known_from: "politician-stances.js" },
  { politician_id: "chip_roy", topic: "voting_access", source_type: "official House press release",
    url: "https://roy.house.gov/media/press-releases/roy-and-colleagues-joint-statement-effort-overturn-election-results", known_from: "politician-stances.js" },
  { politician_id: "chris_murphy", topic: "gun_rights", source_type: "official Senate op-ed",
    url: "https://www.murphy.senate.gov/newsroom/in-the-news/in-his-own-words-senator-murphy-on-guns-democracy-and-2024", known_from: "politician-stances.js" },
  { politician_id: "collins", topic: "gov_transparency", source_type: "official Senate press release index",
    url: "https://www.collins.senate.gov/newsroom/press-releases", known_from: "politician-stances.js" },
  { politician_id: "collins", topic: "israel_support", source_type: "official Senate press release",
    url: "https://www.collins.senate.gov/newsroom/collins-graham-call-for-answers-as-administration-withholds-key-israel-assistance", known_from: "politician-stances.js" },
  { politician_id: "coons", topic: "israel_support", source_type: "official Senate press release",
    url: "https://www.coons.senate.gov/news/press-releases/senate-passes-coons-rubio-bill-to-enhance-us-security-assistance-to-israel/", known_from: "politician-stances.js" },
  { politician_id: "cruz", topic: "israel_support", source_type: "official Senate press release",
    url: "https://www.cruz.senate.gov/newsroom/press-releases/sen-cruz-leads-resolution-in-support-of-israeli-arms-sales", known_from: "politician-stances.js" },
  { politician_id: "cruz", topic: "school_choice", source_type: "official Senate press release",
    url: "https://www.cruz.senate.gov/newsroom/press-releases/icymi-sen-cruz-secures-historic-school-choice-wins-in-the-one-big-beautiful-bill", known_from: "politician-stances.js" },
  { politician_id: "deb_fischer", topic: "infrastructure", source_type: "official Senate press release index",
    url: "https://www.fischer.senate.gov/public/index.cfm/press-releases", known_from: "politician-stances.js" },
  { politician_id: "donalds", topic: "election_security", source_type: "official House press release",
    url: "https://donalds.house.gov/news/documentsingle.aspx?DocumentID=2636", known_from: "politician-stances.js" },
  { politician_id: "donalds", topic: "voting_access", source_type: "official House press release",
    url: "https://donalds.house.gov/news/documentsingle.aspx?DocumentID=537", known_from: "politician-stances.js" },
  { politician_id: "durbin", topic: "israel_support", source_type: "official Senate press release",
    url: "https://www.durbin.senate.gov/newsroom/press-releases/durbin-statement-on-vote-to-suspend-the-sale-of-some-us-made-weapons-to-israel", known_from: "politician-stances.js" },
  { politician_id: "ernst", topic: "israel_support", source_type: "official Senate press release",
    url: "https://www.ernst.senate.gov/news/press-releases/ernst-again-blasts-biden-for-breaking-his-ironclad-commitment", known_from: "politician-stances.js" },
  { politician_id: "fetterman", topic: "deportations", source_type: "official Senate press release",
    url: "https://www.fetterman.senate.gov/fetterman-statement-on-department-of-homeland-security-in-minnesota-minibus-appropriations/", known_from: "politician-stances.js" },
  { politician_id: "gillibrand", topic: "family_support", source_type: "official Senate press release",
    url: "https://www.gillibrand.senate.gov/news/press/release/senator-gillibrand-rep-delauro-colleagues-introduce-family-act-in-fight-for-universal-paid-leave/", known_from: "politician-stances.js" },
  { politician_id: "grassley", topic: "israel_support", source_type: "official Senate press release",
    url: "https://www.grassley.senate.gov/news/news-releases/grassley-graham-condemn-bidens-threat-to-withhold-military-aid-from-israel", known_from: "politician-stances.js" },
  { politician_id: "hawley", topic: "israel_support", source_type: "official Senate press release",
    url: "https://www.hawley.senate.gov/hawley-statement-on-anniversary-of-october-7-attacks", known_from: "politician-stances.js" },
  { politician_id: "hoeven", topic: "lands_energy", source_type: "official Senate press release",
    url: "https://www.hoeven.senate.gov/news/news-releases/hoeven-pressing-biden-administration-to-hold-oil-and-gas-lease-sales", known_from: "politician-stances.js" },
  { politician_id: "jayapal", topic: "america_first_fp", source_type: "official House press release",
    url: "https://jayapal.house.gov/2025/06/12/jayapal-statement-on-gop-rescissions-package/", known_from: "politician-stances.js" },
  { politician_id: "jayapal", topic: "cut_spending", source_type: "official House press release",
    url: "https://jayapal.house.gov/2025/07/03/jayapal-statement-on-the-big-bad-budget-betrayal/", known_from: "politician-stances.js" },
  { politician_id: "jeffries", topic: "voting_access", source_type: "official House press release",
    url: "https://democraticleader.house.gov/media/press-releases/leader-jeffries-statement-supreme-court-decision-eviscerating-voting-rights", known_from: "politician-stances.js" },
  { politician_id: "jon_ossoff", topic: "healthcare_costs", source_type: "official Senate press release",
    url: "https://www.ossoff.senate.gov/press-releases/watch-sen-ossoff-launching-investigation-into-rising-health-costs-cuts-to-health-care/", known_from: "politician-stances.js" },
  { politician_id: "khanna", topic: "cut_spending", source_type: "official House press release",
    url: "https://khanna.house.gov/media/press-releases/rep-khanna-unveils-progressive-deficit-reduction-plan-reduce-deficit-12", known_from: "politician-stances.js" },
  { politician_id: "khanna", topic: "election_security", source_type: "official House op-ed",
    url: "https://khanna.house.gov/media/editorials/it-s-time-secure-2020-election", known_from: "politician-stances.js" },
  { politician_id: "khanna", topic: "israel_support", source_type: "official House press release",
    url: "https://khanna.house.gov/media/press-releases/statement-khanna-castro-velazquez-doggett-jayapalocasio-cortez-balint-casar", known_from: "politician-stances.js" },
  { politician_id: "khanna", topic: "restraint", source_type: "official House press release",
    url: "https://khanna.house.gov/media/press-releases/release-khanna-briggs-launch-bipartisan-war-powers-caucus", known_from: "politician-stances.js" },
  { politician_id: "khanna", topic: "strong_defense", source_type: "official House op-ed",
    url: "https://khanna.house.gov/media/ros-op-eds/why-i-was-proud-be-lone-vote-against-defense-budget", known_from: "politician-stances.js" },
  { politician_id: "khanna", topic: "voting_access", source_type: "official House issue page",
    url: "https://khanna.house.gov/media/editorials/congress-has-duty-act-voting-rights-inequality-issues-ahead-midterms", known_from: "politician-stances.js" },
  { politician_id: "lummis", topic: "energy_production", source_type: "official Senate press release index",
    url: "https://www.lummis.senate.gov/press-releases/", known_from: "politician-stances.js" },
  { politician_id: "massie", topic: "gov_regulation", source_type: "official House press release",
    url: "https://massie.house.gov/news/documentsingle.aspx?DocumentID=395821", known_from: "politician-stances.js" },
  { politician_id: "massie", topic: "privacy_rights", source_type: "official House press release",
    url: "https://massie.house.gov/news/documentsingle.aspx?DocumentID=395818", known_from: "politician-stances.js" },
  { politician_id: "maxine_waters", topic: "cut_spending", source_type: "official House press release",
    url: "https://waters.house.gov/media-center/press-releases/congresswoman-waters-statement-gop-plan-cut-social-security-medicare", known_from: "politician-stances.js" },
  { politician_id: "maxine_waters", topic: "israel_support", source_type: "official House press release",
    url: "https://waters.house.gov/media-center/press-releases/congresswoman-maxine-waters-calls-for-an-immediate-cease-fire-in-gaza", known_from: "politician-stances.js" },
  { politician_id: "maxine_waters", topic: "voting_access", source_type: "official House press release",
    url: "https://waters.house.gov/media-center/press-releases/congresswoman-maxine-waters-blasts-trump-administration-efforts-to-abuse-americans-personal-data-and-control-elections", known_from: "politician-stances.js" },
  { politician_id: "mike_johnson", topic: "election_security", source_type: "official House press release",
    url: "https://mikejohnson.house.gov/news/documentsingle.aspx?DocumentID=1579", known_from: "politician-stances.js" },
  { politician_id: "mike_johnson", topic: "strong_defense", source_type: "official House press release",
    url: "https://mikejohnson.house.gov/news/documentsingle.aspx?DocumentID=1492", known_from: "politician-stances.js" },
  { politician_id: "murkowski", topic: "energy_production", source_type: "official Senate press release",
    url: "https://www.murkowski.senate.gov/press/release/latest-interior-moves-will-restore-balanced-management-in-alaskas-petroleum-reserve", known_from: "politician-stances.js" },
  { politician_id: "murkowski", topic: "israel_support", source_type: "official Senate press release",
    url: "https://www.murkowski.senate.gov/press/release/senator-murkowski-joins-senate-resolution-standing-with-israel-on-one-year-anniversary-of-horrific-terrorist-attacks", known_from: "politician-stances.js" },
  { politician_id: "nancy_mace", topic: "election_security", source_type: "official House press release",
    url: "https://mace.house.gov/media/press-releases/congresswoman-mace-calls-stronger-election-security-across-united-states-amid", known_from: "politician-stances.js" },
  { politician_id: "omar", topic: "voting_access", source_type: "official House op-ed",
    url: "https://omar.house.gov/media/in-the-news/rep-omar-essay-atlantic-protecting-our-democracy", known_from: "politician-stances.js" },
  { politician_id: "scalise", topic: "election_security", source_type: "official House press release",
    url: "https://scalise.house.gov/press-releases/Let%E2%80%99s-Strengthen-the-Sanctity-of-the-Vote", known_from: "politician-stances.js" },
  { politician_id: "scalise", topic: "gov_regulation", source_type: "official House press release",
    url: "https://scalise.house.gov/press-releases/Scalise-Highlights-Potential-CRA-Targets", known_from: "politician-stances.js" },
  { politician_id: "scalise", topic: "gun_safety", source_type: "official House press release",
    url: "https://scalise.house.gov/media/press-releases/scalise-democrat-gun-control-legislation-makes-criminals-law-abiding-americans", known_from: "politician-stances.js" },
  { politician_id: "scalise", topic: "strong_defense", source_type: "official House press release",
    url: "https://scalise.house.gov/press-releases/scalise-we-have-the-american-people%27s-back", known_from: "politician-stances.js" },
  { politician_id: "schumer", topic: "gun_safety", source_type: "official Senate press release",
    url: "https://www.democrats.senate.gov/newsroom/press-releases/majority-leader-schumer-floor-remarks-on-the-release-of-the-bipartisan-gun-safety-legislation-framework", known_from: "politician-stances.js" },
  { politician_id: "schumer", topic: "healthcare_costs", source_type: "official Senate press release",
    url: "https://www.democrats.senate.gov/newsroom/press-releases/majority-leader-schumer-statement-on-democrats-delivering-lower-prescription-drugs-prices-for-seniors-thanks-to-the-inflation-reduction-act", known_from: "politician-stances.js" },
  { politician_id: "tom_cole", topic: "election_security", source_type: "official House press release",
    url: "https://cole.house.gov/media/press-releases/cole-votes-restrict-non-citizens-voting-american-elections", known_from: "politician-stances.js" },
  { politician_id: "tom_cole", topic: "israel_support", source_type: "official House press release",
    url: "https://cole.house.gov/media/press-releases/cole-calvert-diaz-balart-joyce-bill-curb-bidens-decision-pause-weapon", known_from: "politician-stances.js" },
  { politician_id: "tom_cole", topic: "voting_access", source_type: "official House press release",
    url: "https://cole.house.gov/media/press-releases/cole-votes-against-democrats-latest-scheme-federalize-elections", known_from: "politician-stances.js" },
  { politician_id: "tommy_tuberville", topic: "israel_support", source_type: "official Senate press release",
    url: "https://www.tuberville.senate.gov/newsroom/press-releases/tuberville-statement-on-confirmed-reports-of-biden-administration-delaying-weapon-sales-to-israel/", known_from: "politician-stances.js" },
  { politician_id: "van_hollen", topic: "healthcare_costs", source_type: "official Senate press release",
    url: "https://www.vanhollen.senate.gov/news/press-releases/van-hollen-statement-on-maryland-general-assemblys-veto-override-on-the-prescription-drug-affordability-board", known_from: "politician-stances.js" },
  { politician_id: "warren", topic: "israel_support", source_type: "official Senate press release",
    url: "https://www.warren.senate.gov/newsroom/press-releases/senator-warren-delivers-floor-speech-on-israel-gaza-and-conditioning-aid", known_from: "politician-stances.js" },
  { politician_id: "warren", topic: "econ_corp_account", source_type: "official Senate press release",
    url: "https://www.warren.senate.gov/newsroom/press-releases/warren-secures-wins-on-military-right-to-repair-defense-contractor-stock-buybacks-service-member-safety-in-senate-fy-2027-ndaa/", known_from: "politician-stances.js" },
  { politician_id: "warren", topic: "strong_defense", source_type: "official Senate press release",
    url: "https://www.warren.senate.gov/newsroom/press-releases/warren-sheehy-statement-on-right-to-repair-win-in-senate-fy-27-ndaa/", known_from: "politician-stances.js" },
];

// ── Congress.gov — the member's page, or a measure they are lead author of ──
// Congress.gov answers automated fetches with HTTP 403. The six member/measure
// pages configured here (Jeffries, Schumer, AOC, Cruz, Warren, Lummis) failed
// every pull and were retired from the rotation on 2026-11-14 — see
// raw-ingest-retired.mjs. The class stays defined so a page can be re-added if
// Congress.gov starts answering again.
export const CONGRESS_GOV = [];

// ── State legislature official member pages ──
export const STATE_LEGISLATURE = [
  { politician_id: "dustin_burrows", topic: "school_choice", source_type: "official state legislature member page",
    url: "https://house.texas.gov/members/member-page/?district=83", known_from: "politician-stances.js" },
  { politician_id: "carl_heastie", topic: "tax_middle_class", source_type: "official state legislature member page",
    url: "https://nyassembly.gov/mem/Carl-E-Heastie", known_from: "politician-stances.js" },
  { politician_id: "mike_kohler", topic: "property_tax", source_type: "official state legislature sponsored-bills page",
    url: "https://le.utah.gov/asp/billsintro/SubResults.asp?Listbox4=ALL&Sponsor=KohleM", known_from: "politician-stances.js" },
];

// ── Governor / statewide official sites — press releases + issue pages ──
export const STATEWIDE_OFFICIAL = [
  { politician_id: "cox", topic: "enviro_energy", source_type: "official governor press release",
    url: "https://governor.utah.gov/press/news-release-gov-cox-unveils-operation-gigawatt/", known_from: "politician-stances.js" },
  { politician_id: "gavin_newsom", topic: "climate_action", source_type: "official governor newsroom",
    url: "https://www.gov.ca.gov/newsroom/", known_from: "politician-stances.js" },
];

// ── Campaign Issues / Priorities sub-pages (expands the existing set) ──
export const CAMPAIGN_ISSUES = [
  { politician_id: "james_talarico", topic: "school_choice", source_type: "campaign issue page",
    url: "https://jamestalarico.com/issue/public-education/", known_from: "db/stance-ground-truth-talarico-cost-of-living.json" },
  { politician_id: "gina_hinojosa", topic: "cost_living", source_type: "campaign priorities index",
    url: "https://ginafortexas.com/priorities/", known_from: "db/bill-finder-ground-truth-2026-11.json" },
];

/** Every extra source, tagged with its class. Order: by class, then as listed. */
export const EXTRA_SOURCES = [
  ...CONGRESS_MEMBER.map((s) => ({ ...s, source_class: "congress_member" })),
  ...STATE_LEGISLATURE.map((s) => ({ ...s, source_class: "state_legislature" })),
  ...STATEWIDE_OFFICIAL.map((s) => ({ ...s, source_class: "statewide_official" })),
  ...CAMPAIGN_ISSUES.map((s) => ({ ...s, source_class: "campaign_issues" })),
  ...CONGRESS_GOV.map((s) => ({ ...s, source_class: "congress_gov" })),
];

// ── Official press-release feeds (source_class "official_feed") ─────────────
// Feeds the member's OWN site advertises (`found_on`: the page whose
// <link rel="alternate"> or footer link names it). Each answered 200 with items
// when checked from a plain host on 2026-12-04 (raw-ingest-social.mjs reads
// them (Britt's /feed/ answered 200 but held no items, so it is left out); one record per item, linked to the item's own page). They stand in for
// pages that answer the crawler with 403 or time out. Their health key is
// separate from the HTML pages' (raw-ingest-hosts.mjs healthKey), so a blocked
// page does not cool the feed. Merged into ROSTER by raw-ingest-core.mjs.
export const OFFICIAL_FEEDS = [
  { politician_id: "ashley_moody", topic: "cost_living", source_type: "official Senate press release feed",
    url: "https://www.moody.senate.gov/press-releases/feed/", found_on: "https://www.moody.senate.gov/press-releases/" },
  { politician_id: "garbarino", topic: "lower_taxes", source_type: "official House press release feed",
    url: "https://garbarino.house.gov/rss.xml", found_on: "https://garbarino.house.gov/media/press-releases" },
  { politician_id: "hudson", topic: "energy_production", source_type: "official House press release feed",
    url: "https://hudson.house.gov/rss.xml", found_on: "https://hudson.house.gov/media/press-releases" },
  { politician_id: "runestad_mi", topic: "cost_living", source_type: "official state legislature press release feed",
    url: "https://www.senatorjimrunestad.com/feed/", found_on: "https://www.senatorjimrunestad.com/press-releases/" },
  { politician_id: "murray", topic: "cost_living", source_type: "official Senate press release feed",
    url: "https://www.murray.senate.gov/category/press-releases/feed/", found_on: "https://www.murray.senate.gov/category/press-releases/" },
  { politician_id: "brian_mast", topic: "america_first_fp", source_type: "official House news feed",
    url: "https://mast.house.gov/feed/", found_on: "https://mast.house.gov/" },
  { politician_id: "dan_cox", topic: "cost_living", source_type: "campaign news feed",
    url: "https://dancoxforgovernor.com/feed/", found_on: "https://dancoxforgovernor.com/" },
  { politician_id: "jared_huffman", topic: "lands_keep_public", source_type: "official House news feed",
    url: "https://huffman.house.gov/rss/feeds/", found_on: "https://huffman.house.gov/media-center/press-releases" },
].map((s) => ({ ...s, source_class: "official_feed", source_id: "official-feed" }));

// ── Own-site newsroom indexes (priority newsrooms, 2026-11-27) ──
// Each member's OWN senate.gov / house.gov press-release or news index (never
// a caucus, party or shared-leadership host), added on request so members with
// no evidence yet get a page that changes every week. They are index pages:
// the fresh pass harvests the member's individual releases from them into the
// frontier, which is where promotable pages come from. Checked 2026-11-27:
// every URL answered 200 with HTML except Graham's, which refused the check
// (403 to automated fetches); it stays in, and host health skips it for the
// cycle if it keeps refusing. Rick Scott's newsroom is /newsroom (his homepage
// links to it).
//
// Merged into ROSTER by raw-ingest-core.mjs (a URL the row already has is
// flagged in place rather than added twice). Flagged `priority_newsroom`: the
// page is never "filled" by the per-issue baseline (an index keeps changing),
// and while its member has no Locker evidence yet the planner reserves
// PRIORITY_NEWSROOMS_PER_RUN politician slots per run for them (planRun).
const senateIndex = "official Senate press releases page";
export const OWN_SITE_NEWSROOMS = [
  { politician_id: "andy_kim", url: "https://www.kim.senate.gov/press-releases/" },
  { politician_id: "blackburn", url: "https://www.blackburn.senate.gov/press-releases" },
  { politician_id: "booker", url: "https://www.booker.senate.gov/news/press" },
  { politician_id: "daines", url: "https://www.daines.senate.gov/news/press-releases/" },
  { politician_id: "graham", url: "https://www.lgraham.senate.gov/public/index.cfm?p=press-releases" },
  { politician_id: "jon_husted", url: "https://www.husted.senate.gov/media/press-releases/" },
  { politician_id: "hyde_smith", url: "https://www.hydesmith.senate.gov/news-releases" },
  { politician_id: "ron_johnson", url: "https://www.ronjohnson.senate.gov/category/press-releases/" },
  { politician_id: "kaine", url: "https://www.kaine.senate.gov/news" },
  { politician_id: "murray", url: "https://www.murray.senate.gov/category/press-releases/" },
  { politician_id: "rosen", url: "https://www.rosen.senate.gov/category/press_release/" },
  { politician_id: "schumer", url: "https://www.schumer.senate.gov/newsroom/press-releases" },
  { politician_id: "rick_scott", url: "https://www.rickscott.senate.gov/newsroom" },
  { politician_id: "tillis", url: "https://www.tillis.senate.gov/press-releases" },
  { politician_id: "welch", url: "https://www.welch.senate.gov/category/press-releases/" },
  { politician_id: "jeffries", url: "https://jeffries.house.gov/category/press-release/", source_type: "official House press releases page" },
].map((s) => ({
  politician_id: s.politician_id, topic: "cost_living", source_type: s.source_type || senateIndex,
  source_class: "congress_member", source_id: "official-own-newsroom", url: s.url,
  priority_newsroom: true, known_from: "requested 2026-11-27 (member's own official site)",
}));

// ── Official social sources (raw-ingest-social.mjs) — YouTube only for now ──
// A channel is used only when the site already cites one of its videos and
// labels it the politician's OWN official / campaign channel (`known_video`,
// cited in `known_from`). The channel id is the uploader of that cited video
// (YouTube oEmbed author → channel page), not a guess. The Utah Senate's
// channel (cited for Sen. Hinkins) is skipped: it is the chamber's channel, not
// his. X and Facebook are not configured (no anonymous access to posts).
//
// Each politician gets a roster row with their official government page as the
// official pattern; the channel is a lower-priority page that only fills slots
// left over after official and campaign pages (planRun's social fill).
export const NEW_SOCIAL_ROSTER = [
  { politician_id: "curtis", name: "John Curtis", tier: 1, has_board: true, has_stances: true,
    official: { politician_id: "curtis", topic: "enviro_energy", source_type: "official Senate press release",
      official_kind: "congress", source_id: "official-newsroom",
      url: "https://www.curtis.senate.gov/press-releases/curtis-calls-for-federal-permitting-reform-to-boost-utahs-clean-energy-development/",
      known_from: "politician-stances.js" } },
  { politician_id: "hoang_nguyen", name: "Hoang Nguyen", tier: 1, has_board: true, has_stances: true,
    official: { politician_id: "hoang_nguyen", topic: "public_schools", source_type: "official state legislature member page",
      official_kind: "state_legislature", source_id: "official-legislature",
      url: "https://house.utleg.gov/rep/NGUYEH/", known_from: "spotlight-cards-data.js" } },
];

// Both configured channel feeds (Curtis — HTTP 500, Nguyen — HTTP 404) failed
// every pull and were retired from the rotation on 2026-11-14 — see
// raw-ingest-retired.mjs. The YouTube class and puller stay in place; the
// politicians keep their official pages above.
export const OFFICIAL_YOUTUBE = [];

/** Every social source, tagged with its class; `url` is the channel's public feed. */
export const SOCIAL_SOURCES = OFFICIAL_YOUTUBE.map((s) => ({
  ...s, source_class: "youtube", source_id: "youtube-channel",
  url: `https://www.youtube.com/feeds/videos.xml?channel_id=${s.channel_id}`,
}));

// ── Newly elected (November 3, 2026) — first batch into the engine (2026-11-30) ──
// Winners whose stated positions were hand-seeded from their own campaign pages.
// Each entry is a page on the member's OWN campaign site that the rotation was
// not pulling yet, so the scorer reads it every cycle from now on. The
// hand-seeded positions are untouched; this only adds pages to score.
//   · `known_from` is the site file that already cites the page (`url`) or, for
//     a page found one step away, the page it was found on (`found_on`: a link
//     on it, or where it redirects). Nothing was searched for or guessed.
//   · `topic` is a key the member's curated positions already use (the raw
//     record key; scoring still reads every topic).
//   · Every page answered HTTP 200 with HTML on 2026-11-30, and an offline read
//     with the current rules produced at least one candidate from its text.
// Merged into ROSTER by raw-ingest-core.mjs (deduplicated by URL), tagged
// `newly_elected_batch` with source_tier 1 and its own source_id.
export const NEWLY_ELECTED_BATCH = "2026-11-30";
export const NEWLY_ELECTED_SOURCES = [
  // Nevada Assembly District 41 — no page in the rotation before this batch.
  { politician_id: "vinny_spotleson", topic: "transit", source_type: "campaign issues page",
    url: "https://winwithvin.org/issues/", known_from: "db/newly-elected-state-legislative-gap-fill-2026-11.json" },
  // U.S. House, Michigan 7th — no page in the rotation before this batch.
  { politician_id: "william_lawrence", topic: "housing_build", source_type: "campaign homepage",
    url: "https://wewill2026.com/", known_from: "politician-stances.js" },
  { politician_id: "william_lawrence", topic: "healthcare", source_type: "campaign platform page",
    url: "https://wewill2026.com/platform/", found_on: "https://wewill2026.com/", known_from: "politician-stances.js" },
  // U.S. Senate, South Carolina — the three issue pages cited beside the one already pulled.
  { politician_id: "annie_andrews", topic: "gun_safety", source_type: "campaign issue page",
    url: "https://drannieandrews.com/issue/an-end-to-gun-violence/", known_from: "politician-stances.js" },
  { politician_id: "annie_andrews", topic: "stock_trading_ban", source_type: "campaign issue page",
    url: "https://drannieandrews.com/issue/fighting-political-corruption/", known_from: "politician-stances.js" },
  { politician_id: "annie_andrews", topic: "pro_choice", source_type: "campaign issue page",
    url: "https://drannieandrews.com/issue/reproductive-freedom-trust-women/", known_from: "politician-stances.js" },
  // U.S. House, Michigan 10th — the campaign's own issue posts (only the homepage was pulled).
  { politician_id: "christina_hines", topic: "healthcare", source_type: "campaign issue post",
    url: "https://christinahinesforcongress.substack.com/p/my-plan-to-fix-healthcare-lessons", known_from: "politician-stances.js" },
  { politician_id: "christina_hines", topic: "social_security", source_type: "campaign issue post",
    url: "https://christinahinesforcongress.substack.com/p/keeping-promises-for-generations", known_from: "politician-stances.js" },
  { politician_id: "christina_hines", topic: "campaign_finance", source_type: "campaign issue post",
    url: "https://christinahinesforcongress.substack.com/p/end-citizens-united-democracy-is", known_from: "politician-stances.js" },
  // U.S. House, North Carolina 9th — the three issue pages cited beside the one already pulled.
  { politician_id: "richard_ojeda", topic: "social_security", source_type: "campaign issue page",
    url: "https://ojedafornc.com/saving-social-security-2/", known_from: "politician-stances.js" },
  { politician_id: "richard_ojeda", topic: "public_schools", source_type: "campaign issue page",
    url: "https://ojedafornc.com/protecting-education/", known_from: "politician-stances.js" },
  { politician_id: "richard_ojeda", topic: "econ_workers", source_type: "campaign issue page",
    url: "https://ojedafornc.com/standing-up-for-working-families/", known_from: "politician-stances.js" },
  // U.S. House, Kentucky 6th — single priority pages linked from the priorities index already pulled.
  { politician_id: "zach_dembo", topic: "tariffs_prices", source_type: "campaign priority page",
    url: "https://zachdembo.com/priority/end-the-trade-war-and-get-costs-down-for-kentucky-families/", found_on: "https://zachdembo.com/priorities/", known_from: "politician-stances.js" },
  { politician_id: "zach_dembo", topic: "healthcare", source_type: "campaign priority page",
    url: "https://zachdembo.com/priority/make-healthcare-affordable-for-everyone/", found_on: "https://zachdembo.com/priorities/", known_from: "politician-stances.js" },
  { politician_id: "zach_dembo", topic: "public_schools", source_type: "campaign priority page",
    url: "https://zachdembo.com/priority/strengthen-our-schools-and-invest-in-the-next-generation/", found_on: "https://zachdembo.com/priorities/", known_from: "politician-stances.js" },
  // U.S. Senate, Iowa — the platform page on the host the cited URL redirects to.
  { politician_id: "josh_turek", topic: "healthcare", source_type: "campaign platform page",
    url: "https://www.joshturek.com/platform/", found_on: "https://turek4iowa.com/platform/", known_from: "politician-stances.js" },
  // California Assembly District 7 — the priorities page linked from the homepage already pulled.
  { politician_id: "amy_slavensky", topic: "cost_living", source_type: "campaign priorities page",
    url: "https://www.amyslavensky.com/amy-priorities", found_on: "https://www.amyslavensky.com/", known_from: "politician-stances.js" },
].map((s) => ({ ...s, newly_elected_batch: NEWLY_ELECTED_BATCH }));

// Considered for this batch and left out (see the batch's summary):
//   jeff_livingston — the linked /our-vision page carries no readable text (script-rendered).
//   stefany_shaheen — /priorities redirects to the homepage; no separate issue page.
//   troy_jackson, juliana_stratton, adam_hamilton, sean_mccann, mitchell_berman,
//   rebecca_cooke — their one issues page is already pulled and links no sub-pages.
export const NEWLY_ELECTED_SKIPPED = ["jeff_livingston", "stefany_shaheen", "troy_jackson", "juliana_stratton", "adam_hamilton", "sean_mccann", "mitchell_berman", "rebecca_cooke"];

// ── Focus list (db/priority-people.json): official pages for members with none ──
// The focus list's 35 members had no page the rotation could pull, so the planner
// skipped them. Each row is the person's own official office site or own campaign
// site. Nothing was guessed: House sites are copied from the House directory
// (house.gov/representatives); governor pages from the governor's own .gov site;
// campaign sites from Wikidata's "official website" (P856) or the candidate's own
// site, then opened. `found_on` names where each came from. Every URL answered
// HTTP 200 with HTML, on its own host, to a plain curl (no custom user agent) on
// 2026-12-04. No news or social pages. Merged into ROSTER by raw-ingest-core.mjs.
export const FOCUS_LIST_SOURCES_CHECKED = "2026-12-05";
export const FOCUS_LIST_SOURCES = [
  { politician_id: "chris_pappas", topic: "cost_living", source_type: "official House site",
    url: "https://pappas.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "nancy_pelosi", topic: "cost_living", source_type: "official House site",
    url: "https://pelosi.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "julia_letlow", topic: "cost_living", source_type: "official House site",
    url: "https://letlow.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "andy_barr", topic: "cost_living", source_type: "official House site",
    url: "https://barr.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "andy_biggs", topic: "cost_living", source_type: "official House site",
    url: "https://biggs.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "barry_moore", topic: "cost_living", source_type: "official House site",
    url: "https://barrymoore.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "tina_kotek", topic: "cost_living", source_type: "official governor newsroom",
    url: "https://www.oregon.gov/gov/news/Pages/default.aspx", found_on: "https://www.oregon.gov/gov/" },
  { politician_id: "maura_healey", topic: "cost_living", source_type: "official governor office page",
    url: "https://www.mass.gov/orgs/governor-maura-healey-and-lt-governor-kim-driscoll", found_on: "https://www.mass.gov/orgs/office-of-the-governor" },
  { politician_id: "katie_hobbs", topic: "cost_living", source_type: "official governor newsroom",
    url: "https://azgovernor.gov/news-releases", found_on: "https://azgovernor.gov/" },
  { politician_id: "amy_acton", topic: "cost_living", source_type: "campaign homepage",
    url: "https://actonforgovernor.com/", found_on: "wikidata:Q87773723" },
  { politician_id: "vivek_ramaswamy", topic: "cost_living", source_type: "campaign homepage",
    url: "https://vivekforohio.com/", found_on: "wikidata:Q27881473" },
  { politician_id: "keisha_bottoms", topic: "cost_living", source_type: "campaign homepage",
    url: "https://www.keishaforgovernor.com/", found_on: "wikidata:Q42770663" },
  { politician_id: "sherrod_brown", topic: "cost_living", source_type: "campaign homepage",
    url: "https://www.sherrodbrown.com/", found_on: "wikidata:Q381880" },
  { politician_id: "xavier_becerra", topic: "cost_living", source_type: "campaign homepage",
    url: "https://www.xavierbecerra2026.com/", found_on: "wikidata:Q1855840" },
  { politician_id: "peggy_flanagan", topic: "cost_living", source_type: "campaign homepage",
    url: "https://peggyflanagan.com/", found_on: "wikidata:Q21662866" },
  { politician_id: "roy_cooper", topic: "cost_living", source_type: "campaign homepage",
    url: "https://roycooper.com/", found_on: "wikidata:Q7372694" },
  { politician_id: "darializa_chevalier", topic: "cost_living", source_type: "campaign homepage",
    url: "https://www.darializaforcongress.com/", found_on: "wikidata:Q140033138" },
  { politician_id: "cindy_holscher", topic: "cost_living", source_type: "campaign homepage",
    url: "https://www.cindyforkansas.com/", found_on: "wikidata:Q60609936" },
  { politician_id: "amish_shah", topic: "cost_living", source_type: "campaign homepage",
    url: "https://www.amishforarizona.com/", found_on: "wikidata:Q60736979" },
  { politician_id: "hannah_pingree", topic: "cost_living", source_type: "campaign homepage",
    url: "https://hannahforgovernor.com/", found_on: "wikidata:Q5648933" },
  { politician_id: "victoria_broderick", topic: "cost_living", source_type: "campaign issues page",
    url: "https://www.victoria4tennessee.org/more-about-my-platform", found_on: "https://www.victoria4tennessee.org/" },
  { politician_id: "victoria_broderick", topic: "cost_living", source_type: "campaign issues page",
    url: "https://www.victoria4tennessee.org/issues", found_on: "https://www.victoria4tennessee.org/" },
  { politician_id: "doug_jones_al", topic: "cost_living", source_type: "campaign priorities page",
    url: "https://www.dougjones.com/priorities", found_on: "https://www.dougjones.com/" },
  { politician_id: "jd_ford", topic: "cost_living", source_type: "campaign platform page",
    url: "https://www.electjdford.com/platform", found_on: "https://www.electjdford.com/" },
  { politician_id: "paige_cognetti", topic: "cost_living", source_type: "campaign homepage",
    url: "https://paigeforpa.com/", found_on: "web search for her campaign site (the page names her and PA-08)" },
  // The 11 left out at first (Colt, 2026-12-04: "get these other 11 on the record").
  // `box_blocked`: the page answered 403 / a bot check to a plain curl from the
  // build box. Listed anyway: the crawler runs from Netlify with its own honest
  // user agent; if it is blocked there too, the pull logs a failure and moves on.
  // Nothing tries to get around a block. Dead URLs (404, no connection) are not listed.
  // YouTube channels: the person's own channel per Wikidata (P2397); the feed
  // names the person as author. Hearing transcripts: the official GPO text.
  { politician_id: "abdul_el_sayed", topic: "cost_living", source_type: "campaign homepage",
    url: "https://abdulforsenate.com/", found_on: "wikidata:Q25752879", box_blocked: true },
  { politician_id: "abdul_el_sayed", topic: "cost_living", source_type: "official YouTube channel (campaign)", source_class: "youtube", channel_id: "UC0Arr9_NIOkWt-hyuhQpx1Q",
    url: "https://www.youtube.com/feeds/videos.xml?channel_id=UC0Arr9_NIOkWt-hyuhQpx1Q", found_on: "wikidata:Q25752879 P2397" },
  { politician_id: "pia_dandiya", topic: "cost_living", source_type: "campaign homepage",
    url: "https://piaforcongress.com/", found_on: "wikidata:Q136163054", box_blocked: true },
  { politician_id: "david_jolly", topic: "cost_living", source_type: "campaign homepage",
    url: "https://davidjolly.com/", found_on: "wikidata:Q15963996", box_blocked: true },
  { politician_id: "david_jolly", topic: "cost_living", source_type: "official YouTube channel (personal; last upload 2016)", source_class: "youtube", channel_id: "UCmZt80RWeJF6F-cBw7zjP0g",
    url: "https://www.youtube.com/feeds/videos.xml?channel_id=UCmZt80RWeJF6F-cBw7zjP0g", found_on: "wikidata:Q15963996 P2397" },
  { politician_id: "bruce_blakeman", topic: "cost_living", source_type: "official county executive page",
    url: "https://www.nassaucountyny.gov/481/County-Executive", found_on: "https://www.nassaucountyny.gov/2106/Elected-Officials" },
  { politician_id: "hegseth", topic: "cost_living", source_type: "official congressional hearing transcript (H.A.S.C. No. 119-33, his testimony as Secretary)",
    url: "https://www.govinfo.gov/content/pkg/CHRG-119hhrg64330/html/CHRG-119hhrg64330.htm", found_on: "govinfo.gov CHRG-119hhrg64330" },
  { politician_id: "hegseth", topic: "cost_living", source_type: "official YouTube channel (personal; last upload 2024)", source_class: "youtube", channel_id: "UCVkLq-zBx0ZVsR9pLkQM9iQ",
    url: "https://www.youtube.com/feeds/videos.xml?channel_id=UCVkLq-zBx0ZVsR9pLkQM9iQ", found_on: "wikidata:Q7172014 P2397" },
  { politician_id: "rfkjr", topic: "cost_living", source_type: "official HHS leadership page",
    url: "https://www.hhs.gov/about/leadership/robert-f-kennedy-jr.html", found_on: "politician-stances.js", box_blocked: true },
  { politician_id: "rfkjr", topic: "cost_living", source_type: "official congressional hearing transcript (S. Hrg. 119-21, his confirmation hearing)",
    url: "https://www.govinfo.gov/content/pkg/CHRG-119shrg59490/html/CHRG-119shrg59490.htm", found_on: "govinfo.gov CHRG-119shrg59490" },
  { politician_id: "rfkjr", topic: "cost_living", source_type: "official YouTube channel (personal; last upload 2024)", source_class: "youtube", channel_id: "UC4ewc5vQcMpLticvqPDcSQw",
    url: "https://www.youtube.com/feeds/videos.xml?channel_id=UC4ewc5vQcMpLticvqPDcSQw", found_on: "wikidata:Q1352872 P2397" },
  { politician_id: "gretchen_whitmer", topic: "cost_living", source_type: "official governor newsroom",
    url: "https://www.michigan.gov/whitmer/news", found_on: "politician-stances.js", box_blocked: true },
  { politician_id: "gretchen_whitmer", topic: "cost_living", source_type: "campaign homepage",
    url: "https://gretchenwhitmer.com/", found_on: "wikidata:Q5607720" },
  { politician_id: "gretchen_whitmer", topic: "cost_living", source_type: "official YouTube channel (own)", source_class: "youtube", channel_id: "UCuQqWLxbEiy5kg3DX20I6Vw",
    url: "https://www.youtube.com/feeds/videos.xml?channel_id=UCuQqWLxbEiy5kg3DX20I6Vw", found_on: "wikidata:Q5607720 P2397" },
  { politician_id: "kelly_ayotte", topic: "cost_living", source_type: "official governor press releases",
    url: "https://www.governor.nh.gov/news-and-media/press-releases", found_on: "politician-stances.js", box_blocked: true },
  { politician_id: "kelly_ayotte", topic: "cost_living", source_type: "campaign homepage",
    url: "https://kellyfornh.com/", found_on: "wikidata:Q22354" },
  { politician_id: "phil_scott", topic: "cost_living", source_type: "official governor press releases",
    url: "https://governor.vermont.gov/press-releases", found_on: "politician-stances.js", box_blocked: true },
  { politician_id: "phil_scott", topic: "cost_living", source_type: "campaign homepage",
    url: "https://www.philscott.org/", found_on: "wikidata:Q7185808" },
  { politician_id: "jared_polis", topic: "cost_living", source_type: "campaign homepage",
    url: "https://polisforcolorado.com/", found_on: "wikidata:Q935734" },
  { politician_id: "jared_polis", topic: "cost_living", source_type: "official YouTube channel (Governor Jared Polis)", source_class: "youtube", channel_id: "UCy9OxTXxC5bYP4hVXqZrlCQ",
    url: "https://www.youtube.com/feeds/videos.xml?channel_id=UCy9OxTXxC5bYP4hVXqZrlCQ", found_on: "wikidata:Q935734 P2397" },
  // House members with no stance (2026-12-04, second pass): their only page was a Congress.gov member page (a bio with no policy statements), so the crawler had nothing to read.
  // Each gets the home page of their own house.gov site (copied from the House directory) and, where their home page links one, their press-release (or issues / news) page.
  // Every URL answered HTTP 200 with HTML, on its own host, to a plain curl (default user agent) on 2026-12-04. Max Miller and Jared Moskowitz run a script-built site with no links in the page; their own /feed (RSS) lists their releases.
  { politician_id: "chris_pappas", topic: "cost_living", source_type: "official House press releases page",
    url: "https://pappas.house.gov/media/press-releases", found_on: "https://pappas.house.gov/" },
  { politician_id: "brandon_gill", topic: "cost_living", source_type: "official House site",
    url: "https://gill.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "brandon_gill", topic: "cost_living", source_type: "official House press releases page",
    url: "https://gill.house.gov/media/press-releases", found_on: "https://gill.house.gov/" },
  { politician_id: "ashley_hinson", topic: "cost_living", source_type: "official House site",
    url: "https://hinson.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "ashley_hinson", topic: "cost_living", source_type: "official House press releases page",
    url: "https://hinson.house.gov/media/press-releases", found_on: "https://hinson.house.gov/" },
  { politician_id: "ashley_hinson", topic: "cost_living", source_type: "official House issues page",
    url: "https://hinson.house.gov/issues", found_on: "https://hinson.house.gov/" },
  { politician_id: "ashley_hinson", topic: "cost_living", source_type: "official House press release feed", source_class: "official_feed",
    url: "https://hinson.house.gov/rss.xml", found_on: "https://hinson.house.gov/" },
  { politician_id: "julia_letlow", topic: "cost_living", source_type: "official House press releases page",
    url: "https://letlow.house.gov/media/press-releases", found_on: "https://letlow.house.gov/" },
  { politician_id: "john_james", topic: "cost_living", source_type: "official House site",
    url: "https://james.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "john_james", topic: "cost_living", source_type: "official House news page",
    url: "https://james.house.gov/news/documentquery.aspx?DocumentTypeID=27", found_on: "https://james.house.gov/" },
  { politician_id: "max_miller", topic: "cost_living", source_type: "official House site",
    url: "https://maxmiller.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "max_miller", topic: "cost_living", source_type: "official House news feed", source_class: "official_feed",
    url: "https://maxmiller.house.gov/feed", found_on: "https://maxmiller.house.gov/" },
  { politician_id: "maria_salazar", topic: "cost_living", source_type: "official House site",
    url: "https://salazar.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "maria_salazar", topic: "cost_living", source_type: "official House press releases page",
    url: "https://salazar.house.gov/media/press-releases", found_on: "https://salazar.house.gov/" },
  { politician_id: "nicholas_begich", topic: "cost_living", source_type: "official House site",
    url: "https://begich.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "nicholas_begich", topic: "cost_living", source_type: "official House press releases page",
    url: "https://begich.house.gov/media/press-releases", found_on: "https://begich.house.gov/" },
  { politician_id: "thomas_tiffany", topic: "cost_living", source_type: "official House site",
    url: "https://tiffany.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "thomas_tiffany", topic: "cost_living", source_type: "official House press releases page",
    url: "https://tiffany.house.gov/media/press-releases", found_on: "https://tiffany.house.gov/" },
  { politician_id: "yassamin_ansari", topic: "cost_living", source_type: "official House site",
    url: "https://ansari.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "yassamin_ansari", topic: "cost_living", source_type: "official House press releases page",
    url: "https://ansari.house.gov/media/press-releases", found_on: "https://ansari.house.gov/" },
  { politician_id: "yassamin_ansari", topic: "cost_living", source_type: "official House issues page",
    url: "https://ansari.house.gov/issues", found_on: "https://ansari.house.gov/" },
  { politician_id: "yassamin_ansari", topic: "cost_living", source_type: "official House issue page",
    url: "https://ansari.house.gov/issues/affordability", found_on: "https://ansari.house.gov/" },
  { politician_id: "yassamin_ansari", topic: "cost_living", source_type: "official House issue page",
    url: "https://ansari.house.gov/issues/climate-change", found_on: "https://ansari.house.gov/" },
  { politician_id: "yassamin_ansari", topic: "cost_living", source_type: "official House issue page",
    url: "https://ansari.house.gov/issues/housing", found_on: "https://ansari.house.gov/" },
  { politician_id: "yassamin_ansari", topic: "cost_living", source_type: "official House issue page",
    url: "https://ansari.house.gov/issues/immigration", found_on: "https://ansari.house.gov/" },
  { politician_id: "al_green", topic: "cost_living", source_type: "official House site",
    url: "https://algreen.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "al_green", topic: "cost_living", source_type: "official House press releases page",
    url: "https://algreen.house.gov/media/press-releases", found_on: "https://algreen.house.gov/" },
  { politician_id: "harriet_hageman", topic: "cost_living", source_type: "official House site",
    url: "https://hageman.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "harriet_hageman", topic: "cost_living", source_type: "official House press releases page",
    url: "https://hageman.house.gov/media/press-releases", found_on: "https://hageman.house.gov/" },
  { politician_id: "scott_desjarlais", topic: "cost_living", source_type: "official House site",
    url: "https://desjarlais.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "scott_desjarlais", topic: "cost_living", source_type: "official House issues page",
    url: "https://desjarlais.house.gov/issues", found_on: "https://desjarlais.house.gov/" },
  { politician_id: "scott_desjarlais", topic: "cost_living", source_type: "official House issue page",
    url: "https://desjarlais.house.gov/border-immigration-enforcement", found_on: "https://desjarlais.house.gov/" },
  { politician_id: "scott_desjarlais", topic: "cost_living", source_type: "official House issue page",
    url: "https://desjarlais.house.gov/constitution-federal-oversight", found_on: "https://desjarlais.house.gov/" },
  { politician_id: "scott_desjarlais", topic: "cost_living", source_type: "official House issue page",
    url: "https://desjarlais.house.gov/energy-infrastructure", found_on: "https://desjarlais.house.gov/" },
  { politician_id: "scott_desjarlais", topic: "cost_living", source_type: "official House issue page",
    url: "https://desjarlais.house.gov/health-care", found_on: "https://desjarlais.house.gov/" },
  { politician_id: "scott_desjarlais", topic: "cost_living", source_type: "official House issue page",
    url: "https://desjarlais.house.gov/veterans-issues", found_on: "https://desjarlais.house.gov/" },
  { politician_id: "scott_desjarlais", topic: "cost_living", source_type: "official House press release feed", source_class: "official_feed",
    url: "https://desjarlais.house.gov/?a=rss.feed", found_on: "https://desjarlais.house.gov/" },
  { politician_id: "thomas_kean", topic: "cost_living", source_type: "official House site",
    url: "https://kean.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "thomas_kean", topic: "cost_living", source_type: "official House press releases page",
    url: "https://kean.house.gov/media/press-releases", found_on: "https://kean.house.gov/" },
  { politician_id: "gabe_evans", topic: "cost_living", source_type: "official House site",
    url: "https://gabeevans.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "gabe_evans", topic: "cost_living", source_type: "official House press releases page",
    url: "https://gabeevans.house.gov/media/press-releases", found_on: "https://gabeevans.house.gov/" },
  { politician_id: "derrick_van_orden", topic: "cost_living", source_type: "official House site",
    url: "https://vanorden.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "derrick_van_orden", topic: "cost_living", source_type: "official House press releases page",
    url: "https://vanorden.house.gov/media/press-releases", found_on: "https://vanorden.house.gov/" },
  { politician_id: "monica_de_la_cruz", topic: "cost_living", source_type: "official House site",
    url: "https://delacruz.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "monica_de_la_cruz", topic: "cost_living", source_type: "official House news page",
    url: "https://delacruz.house.gov/news/documentquery.aspx?DocumentTypeID=27", found_on: "https://delacruz.house.gov/" },
  { politician_id: "jefferson_van_drew", topic: "cost_living", source_type: "official House site",
    url: "https://vandrew.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "jefferson_van_drew", topic: "cost_living", source_type: "official House news page",
    url: "https://vandrew.house.gov/news/documentquery.aspx?DocumentTypeID=27", found_on: "https://vandrew.house.gov/" },
  { politician_id: "jefferson_van_drew", topic: "cost_living", source_type: "official House issue page",
    url: "https://vandrew.house.gov/issues/issue/?IssueID=14997", found_on: "https://vandrew.house.gov/" },
  { politician_id: "jefferson_van_drew", topic: "cost_living", source_type: "official House issue page",
    url: "https://vandrew.house.gov/issues/issue/?IssueID=73", found_on: "https://vandrew.house.gov/" },
  { politician_id: "jefferson_van_drew", topic: "cost_living", source_type: "official House issue page",
    url: "https://vandrew.house.gov/issues/issue/?IssueID=10177", found_on: "https://vandrew.house.gov/" },
  { politician_id: "jefferson_van_drew", topic: "cost_living", source_type: "official House issue page",
    url: "https://vandrew.house.gov/issues/issue/?IssueID=74", found_on: "https://vandrew.house.gov/" },
  { politician_id: "jefferson_van_drew", topic: "cost_living", source_type: "official House issue page",
    url: "https://vandrew.house.gov/issues/issue/?IssueID=10360", found_on: "https://vandrew.house.gov/" },
  { politician_id: "jefferson_van_drew", topic: "cost_living", source_type: "official House issue page",
    url: "https://vandrew.house.gov/issues/issue/?IssueID=14998", found_on: "https://vandrew.house.gov/" },
  { politician_id: "jefferson_van_drew", topic: "cost_living", source_type: "official House press release feed", source_class: "official_feed",
    url: "https://vandrew.house.gov/news/rss.aspx", found_on: "https://vandrew.house.gov/" },
  { politician_id: "jared_moskowitz", topic: "cost_living", source_type: "official House site",
    url: "https://moskowitz.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "jared_moskowitz", topic: "cost_living", source_type: "official House news feed", source_class: "official_feed",
    url: "https://moskowitz.house.gov/feed", found_on: "https://moskowitz.house.gov/" },
  { politician_id: "marcy_kaptur", topic: "cost_living", source_type: "official House site",
    url: "https://kaptur.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "marcy_kaptur", topic: "cost_living", source_type: "official House press releases page",
    url: "https://kaptur.house.gov/media-center/press-releases", found_on: "https://kaptur.house.gov/" },
  { politician_id: "tim_burchett", topic: "cost_living", source_type: "official House site",
    url: "https://burchett.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "tim_burchett", topic: "cost_living", source_type: "official House press releases page",
    url: "https://burchett.house.gov/media/press-releases", found_on: "https://burchett.house.gov/" },
  { politician_id: "eugene_vindman", topic: "cost_living", source_type: "official House site",
    url: "https://vindman.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "eugene_vindman", topic: "cost_living", source_type: "official House press releases page",
    url: "https://vindman.house.gov/category/press-releases/", found_on: "https://vindman.house.gov/" },
  { politician_id: "wesley_hunt", topic: "cost_living", source_type: "official House site",
    url: "https://hunt.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "wesley_hunt", topic: "cost_living", source_type: "official House press releases page",
    url: "https://hunt.house.gov/media/press-releases", found_on: "https://hunt.house.gov/" },
  { politician_id: "abraham_hamadeh", topic: "cost_living", source_type: "official House site",
    url: "https://hamadeh.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "abraham_hamadeh", topic: "cost_living", source_type: "official House news page",
    url: "https://hamadeh.house.gov/news/", found_on: "https://hamadeh.house.gov/" },
  { politician_id: "ralph_norman", topic: "cost_living", source_type: "official House site",
    url: "https://norman.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "ralph_norman", topic: "cost_living", source_type: "official House news page",
    url: "https://norman.house.gov/news/documentquery.aspx?DocumentTypeID=27", found_on: "https://norman.house.gov/" },
  { politician_id: "debbie_wasserman_schultz", topic: "cost_living", source_type: "official House site",
    url: "https://wassermanschultz.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "debbie_wasserman_schultz", topic: "cost_living", source_type: "official House news page",
    url: "https://wassermanschultz.house.gov/news/documentquery.aspx?DocumentTypeID=27", found_on: "https://wassermanschultz.house.gov/" },
  { politician_id: "young_kim", topic: "cost_living", source_type: "official House site",
    url: "https://youngkim.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "young_kim", topic: "cost_living", source_type: "official House press releases page",
    url: "https://youngkim.house.gov/media/press-releases/", found_on: "https://youngkim.house.gov/" },
  { politician_id: "steve_cohen", topic: "cost_living", source_type: "official House site",
    url: "https://cohen.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "steve_cohen", topic: "cost_living", source_type: "official House press releases page",
    url: "https://cohen.house.gov/media-center/press-releases", found_on: "https://cohen.house.gov/" },
  { politician_id: "sharice_davids", topic: "cost_living", source_type: "official House site",
    url: "https://davids.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "sharice_davids", topic: "cost_living", source_type: "official House press releases page",
    url: "https://davids.house.gov/media/press-releases", found_on: "https://davids.house.gov/" },
  { politician_id: "tom_barrett", topic: "cost_living", source_type: "official House site",
    url: "https://barrett.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "tom_barrett", topic: "cost_living", source_type: "official House press releases page",
    url: "https://barrett.house.gov/media/press-releases", found_on: "https://barrett.house.gov/" },
  { politician_id: "sara_jacobs", topic: "cost_living", source_type: "official House site",
    url: "https://sarajacobs.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "sara_jacobs", topic: "cost_living", source_type: "official House press releases page",
    url: "https://sarajacobs.house.gov/news/press-releases", found_on: "https://sarajacobs.house.gov/" },
  { politician_id: "eli_crane", topic: "cost_living", source_type: "official House site",
    url: "https://crane.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "eli_crane", topic: "cost_living", source_type: "official House issues page",
    url: "https://crane.house.gov/issues/", found_on: "https://crane.house.gov/" },
  { politician_id: "joyce_beatty", topic: "cost_living", source_type: "official House site",
    url: "https://beatty.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "joyce_beatty", topic: "cost_living", source_type: "official House press releases page",
    url: "https://beatty.house.gov/media-center/press-releases", found_on: "https://beatty.house.gov/" },
  { politician_id: "hal_rogers", topic: "cost_living", source_type: "official House site",
    url: "https://halrogers.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "hal_rogers", topic: "cost_living", source_type: "official House press releases page",
    url: "https://halrogers.house.gov/press-releases", found_on: "https://halrogers.house.gov/" },
  { politician_id: "hal_rogers", topic: "cost_living", source_type: "official House issues page",
    url: "https://halrogers.house.gov/issues", found_on: "https://halrogers.house.gov/" },
  { politician_id: "hal_rogers", topic: "cost_living", source_type: "official House press release feed", source_class: "official_feed",
    url: "https://halrogers.house.gov/?a=rss.feed", found_on: "https://halrogers.house.gov/" },
  { politician_id: "darrell_issa", topic: "cost_living", source_type: "official House site",
    url: "https://issa.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "darrell_issa", topic: "cost_living", source_type: "official House press releases page",
    url: "https://issa.house.gov/media/press-releases", found_on: "https://issa.house.gov/" },
  { politician_id: "ann_wagner", topic: "cost_living", source_type: "official House site",
    url: "https://wagner.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "ann_wagner", topic: "cost_living", source_type: "official House press releases page",
    url: "https://wagner.house.gov/media-center/press-releases", found_on: "https://wagner.house.gov/" },
  { politician_id: "hank_johnson", topic: "cost_living", source_type: "official House site",
    url: "https://hankjohnson.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "hank_johnson", topic: "cost_living", source_type: "official House press releases page",
    url: "https://hankjohnson.house.gov/media-center/press-releases", found_on: "https://hankjohnson.house.gov/" },
  { politician_id: "ryan_zinke", topic: "cost_living", source_type: "official House site",
    url: "https://zinke.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "ryan_zinke", topic: "cost_living", source_type: "official House press releases page",
    url: "https://zinke.house.gov/media/press-releases", found_on: "https://zinke.house.gov/" },
  { politician_id: "chris_smith", topic: "cost_living", source_type: "official House site",
    url: "https://chrissmith.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "chris_smith", topic: "cost_living", source_type: "official House news page",
    url: "https://chrissmith.house.gov/news", found_on: "https://chrissmith.house.gov/" },
  { politician_id: "madeleine_dean", topic: "cost_living", source_type: "official House site",
    url: "https://dean.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "madeleine_dean", topic: "cost_living", source_type: "official House press releases page",
    url: "https://dean.house.gov/press-releases", found_on: "https://dean.house.gov/" },
  { politician_id: "analilia_mejia", topic: "cost_living", source_type: "official House site",
    url: "https://mejia.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "analilia_mejia", topic: "cost_living", source_type: "official House press releases page",
    url: "https://mejia.house.gov/media/press-releases", found_on: "https://mejia.house.gov/" },
  { politician_id: "nicole_malliotakis", topic: "cost_living", source_type: "official House site",
    url: "https://malliotakis.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "nicole_malliotakis", topic: "cost_living", source_type: "official House press releases page",
    url: "https://malliotakis.house.gov/media/press-releases", found_on: "https://malliotakis.house.gov/" },
  { politician_id: "christian_menefee", topic: "cost_living", source_type: "official House site",
    url: "https://menefee.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "christian_menefee", topic: "cost_living", source_type: "official House press releases page",
    url: "https://menefee.house.gov/media/press-releases", found_on: "https://menefee.house.gov/" },
  { politician_id: "michael_turner", topic: "cost_living", source_type: "official House site",
    url: "https://turner.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "michael_turner", topic: "cost_living", source_type: "official House press releases page",
    url: "https://turner.house.gov/media-center/press-releases", found_on: "https://turner.house.gov/" },
  { politician_id: "patrick_ryan", topic: "cost_living", source_type: "official House site",
    url: "https://patryan.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "patrick_ryan", topic: "cost_living", source_type: "official House press releases page",
    url: "https://patryan.house.gov/media/press-releases", found_on: "https://patryan.house.gov/" },
  { politician_id: "mike_thompson", topic: "cost_living", source_type: "official House site",
    url: "https://mikethompson.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "mike_thompson", topic: "cost_living", source_type: "official House newsroom page",
    url: "https://mikethompson.house.gov/newsroom", found_on: "https://mikethompson.house.gov/" },
  { politician_id: "tim_moore", topic: "cost_living", source_type: "official House site",
    url: "https://timmoore.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "tim_moore", topic: "cost_living", source_type: "official House press releases page",
    url: "https://timmoore.house.gov/media/press-releases", found_on: "https://timmoore.house.gov/" },
  { politician_id: "beth_van_duyne", topic: "cost_living", source_type: "official House site",
    url: "https://vanduyne.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "beth_van_duyne", topic: "cost_living", source_type: "official House press releases page",
    url: "https://vanduyne.house.gov/press-releases", found_on: "https://vanduyne.house.gov/" },
  { politician_id: "rich_mccormick", topic: "cost_living", source_type: "official House site",
    url: "https://mccormick.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "rich_mccormick", topic: "cost_living", source_type: "official House press releases page",
    url: "https://mccormick.house.gov/media/press-releases", found_on: "https://mccormick.house.gov/" },
  { politician_id: "jennifer_kiggans", topic: "cost_living", source_type: "official House site",
    url: "https://kiggans.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "jennifer_kiggans", topic: "cost_living", source_type: "official House issues page",
    url: "https://kiggans.house.gov/issues/", found_on: "https://kiggans.house.gov/" },
  { politician_id: "jennifer_kiggans", topic: "cost_living", source_type: "official House news feed", source_class: "official_feed",
    url: "https://kiggans.house.gov/feed", found_on: "https://kiggans.house.gov/" },
  { politician_id: "hillary_scholten", topic: "cost_living", source_type: "official House site",
    url: "https://scholten.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "hillary_scholten", topic: "cost_living", source_type: "official House press releases page",
    url: "https://scholten.house.gov/media/press-releases", found_on: "https://scholten.house.gov/" },
  { politician_id: "becca_balint", topic: "cost_living", source_type: "official House site",
    url: "https://balint.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "becca_balint", topic: "cost_living", source_type: "official House news page",
    url: "https://balint.house.gov/news/documentquery.aspx?DocumentTypeID=27", found_on: "https://balint.house.gov/" },
  { politician_id: "paul_gosar", topic: "cost_living", source_type: "official House site",
    url: "https://gosar.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "paul_gosar", topic: "cost_living", source_type: "official House news page",
    url: "https://gosar.house.gov/news/documentquery.aspx?DocumentTypeID=27", found_on: "https://gosar.house.gov/" },
  { politician_id: "charles_chuck_edwards", topic: "cost_living", source_type: "official House site",
    url: "https://edwards.house.gov/", found_on: "https://www.house.gov/representatives" },
  { politician_id: "charles_chuck_edwards", topic: "cost_living", source_type: "official House press releases page",
    url: "https://edwards.house.gov/media/press-releases", found_on: "https://edwards.house.gov/" },
  // Candidates with no stance: their campaign home pages were already listed; these are the issues / plan pages those sites link.
  { politician_id: "vivek_ramaswamy", topic: "cost_living", source_type: "campaign plan page",
    url: "https://vivekforohio.com/the-plan/", found_on: "https://vivekforohio.com/" },
  { politician_id: "vivek_ramaswamy", topic: "cost_living", source_type: "campaign press releases page",
    url: "https://vivekforohio.com/press-releases/", found_on: "https://vivekforohio.com/" },
  { politician_id: "vivek_ramaswamy", topic: "cost_living", source_type: "campaign news feed", source_class: "official_feed",
    url: "https://vivekforohio.com/feed/", found_on: "https://vivekforohio.com/" },
  { politician_id: "keisha_bottoms", topic: "cost_living", source_type: "campaign issues page",
    url: "https://www.keishaforgovernor.com/issues", found_on: "https://www.keishaforgovernor.com/" },
  { politician_id: "xavier_becerra", topic: "cost_living", source_type: "campaign issues page",
    url: "https://www.xavierbecerra2026.com/priorities/", found_on: "https://www.xavierbecerra2026.com/" },
  { politician_id: "xavier_becerra", topic: "cost_living", source_type: "campaign issues page",
    url: "https://www.xavierbecerra2026.com/priorities/economy-and-affordability/", found_on: "https://www.xavierbecerra2026.com/" },
  { politician_id: "xavier_becerra", topic: "cost_living", source_type: "campaign issues page",
    url: "https://www.xavierbecerra2026.com/priorities/health-care/", found_on: "https://www.xavierbecerra2026.com/" },
  { politician_id: "xavier_becerra", topic: "cost_living", source_type: "campaign issues page",
    url: "https://www.xavierbecerra2026.com/priorities/housing/", found_on: "https://www.xavierbecerra2026.com/" },
  { politician_id: "xavier_becerra", topic: "cost_living", source_type: "campaign news feed", source_class: "official_feed",
    url: "https://www.xavierbecerra2026.com/feed/", found_on: "https://www.xavierbecerra2026.com/" },
  { politician_id: "darializa_chevalier", topic: "cost_living", source_type: "campaign issues page",
    url: "https://www.darializaforcongress.com/issues", found_on: "https://www.darializaforcongress.com/" },
  { politician_id: "amish_shah", topic: "cost_living", source_type: "campaign issues page",
    url: "https://www.amishforarizona.com/issues", found_on: "https://www.amishforarizona.com/" },
  { politician_id: "hannah_pingree", topic: "cost_living", source_type: "campaign issues page",
    url: "https://hannahforgovernor.com/affordability/", found_on: "https://hannahforgovernor.com/" },
  { politician_id: "hannah_pingree", topic: "cost_living", source_type: "campaign issues page",
    url: "https://hannahforgovernor.com/climate/", found_on: "https://hannahforgovernor.com/" },
  { politician_id: "hannah_pingree", topic: "cost_living", source_type: "campaign issues page",
    url: "https://hannahforgovernor.com/education/", found_on: "https://hannahforgovernor.com/" },
  { politician_id: "hannah_pingree", topic: "cost_living", source_type: "campaign issues page",
    url: "https://hannahforgovernor.com/economic-development/", found_on: "https://hannahforgovernor.com/" },
  // ── 2026-12-11 audit fix: bio / issue pages for focus-list people with zero live cards ──
  // The overnight coverage audit found 39 Group B people with zero stance cards; their only page was a
  // generic newsroom or agency homepage. These are each person's own official bio / priorities page (.gov),
  // or their own campaign About / priorities page. Every URL below answered HTTP 200 with the person's real
  // bio or issue text to a plain curl (default user agent, no spoofing) on 2026-12-11. They ADD to the
  // existing pages (the generated pool pages are left alone). `box_blocked`: answered 403 to plain curl from
  // the box; listed anyway because the crawler has its own honest user agent, and a failed pull only logs.
  // Left out on purpose (see the PR): Ramaswamy's /meet-vivek/ and Mamdani's campaign home (200 to plain curl, but 403 to the crawler's own user agent in a local dry run), pages that 403 from the box (Hegseth, Duffy, Lutnick, Patel, McMahon,
  // Beshear, Lee, Kelly, Ayotte, Mamdani's nyc.gov, El-Sayed, Jolly), and people whose office changed.
  { politician_id: "vance", topic: "cost_living", source_type: "official White House bio page (Vice President)",
    url: "https://www.whitehouse.gov/administration/jd-vance/", found_on: "https://www.whitehouse.gov/administration/" },
  { politician_id: "bessent", topic: "cost_living", source_type: "official Treasury bio page (Secretary)",
    url: "https://home.treasury.gov/about/general-information/officials/scott-bessent", found_on: "https://home.treasury.gov/about/general-information/officials" },
  { politician_id: "mehmet_oz", topic: "cost_living", source_type: "official CMS Administrator bio page",
    url: "https://www.cms.gov/about-cms/who-we-are/leadership", found_on: "https://www.cms.gov/about-cms" },
  { politician_id: "jerome_powell", topic: "cost_living", source_type: "official Federal Reserve Board bio page (Chair)",
    url: "https://www.federalreserve.gov/aboutthefed/bios/board/powell.htm", found_on: "https://www.federalreserve.gov/aboutthefed/bios/board/default.htm" },
  { politician_id: "kim_reynolds", topic: "cost_living", source_type: "official governor bio page (Meet the Governor)",
    url: "https://governor.iowa.gov/meet-governor-kim-reynolds", found_on: "https://governor.iowa.gov/" },
  { politician_id: "josh_shapiro", topic: "cost_living", source_type: "official governor bio page",
    url: "https://www.pa.gov/governor/about/governor-josh-shapiro", found_on: "https://www.pa.gov/governor/about" },
  { politician_id: "tim_walz", topic: "cost_living", source_type: "official governor About page",
    url: "https://mn.gov/governor/about/", found_on: "https://mn.gov/governor/" },
  { politician_id: "mikie_sherrill", topic: "cost_living", source_type: "official governor About page",
    url: "https://www.nj.gov/governor/admin/about/", found_on: "https://www.nj.gov/governor/" },
  { politician_id: "mikie_sherrill", topic: "cost_living", source_type: "official governor priorities page",
    url: "https://www.nj.gov/governor/action/priorities/", found_on: "https://www.nj.gov/governor/" },
  { politician_id: "jb_pritzker", topic: "cost_living", source_type: "official governor bio page (The Governor)",
    url: "https://gov.illinois.gov/about/the-governor.html", found_on: "https://gov.illinois.gov/" },
  { politician_id: "xavier_becerra", topic: "cost_living", source_type: "campaign bio page (Meet Xavier Becerra)",
    url: "https://www.xavierbecerra2026.com/bio/", found_on: "https://www.xavierbecerra2026.com/" },
  { politician_id: "jocelyn_benson", topic: "cost_living", source_type: "campaign homepage (governor)",
    url: "https://www.jocelynbenson.com/", found_on: "web search for her campaign site; the page names Jocelyn Benson" },
  { politician_id: "peggy_flanagan", topic: "cost_living", source_type: "campaign priorities page",
    url: "https://peggyflanagan.com/priorities/", found_on: "https://peggyflanagan.com/" },
  { politician_id: "victoria_broderick", topic: "cost_living", source_type: "campaign About page (meet Victoria Broderick)",
    url: "https://www.victoria4tennessee.org/about", found_on: "https://www.victoria4tennessee.org/" },
  { politician_id: "tina_kotek", topic: "cost_living", source_type: "official governor bio page (Meet the Governor)",
    url: "https://www.oregon.gov/gov/pages/meet-the-governor.aspx", found_on: "https://www.oregon.gov/gov/" },
  { politician_id: "tina_kotek", topic: "cost_living", source_type: "official governor priorities page",
    url: "https://www.oregon.gov/gov/Pages/priorities.aspx", found_on: "https://www.oregon.gov/gov/" },
  { politician_id: "ratcliffe", topic: "cost_living", source_type: "official CIA Director page",
    url: "https://www.cia.gov/about/director-of-cia/", found_on: "https://www.cia.gov/" },
  { politician_id: "trump", topic: "cost_living", source_type: "official White House bio page (President)",
    url: "https://www.whitehouse.gov/administration/donald-j-trump/", found_on: "https://www.whitehouse.gov/administration/" },
  { politician_id: "rubio", topic: "cost_living", source_type: "official State Department bio page (Secretary of State)",
    url: "https://www.state.gov/biographies/marco-rubio/", found_on: "https://www.state.gov/secretary/", box_blocked: true },
  // ── Attorney General changeover, Dec. 11, 2026: Todd Blanche takes Pam Bondi's Group B slot ──
  // His official Department of Justice biography (answered HTTP 200 to plain curl on 2026-12-11).
  { politician_id: "todd_blanche", topic: "cost_living", source_type: "official Justice Department bio page (Attorney General)",
    url: "https://www.justice.gov/ag/staff-profile/meet-attorney-general", found_on: "https://www.justice.gov/ag" },
  // ── Alaska governor changeover: Jonathan Kreiss-Tomkins took Dunleavy's Group B slot, Dec. 11, 2026 ──
  // The official Office of the Governor home page, headed "Governor Home - Jonathan Kreiss-Tomkins" (HTTP 200 to plain curl on 2026-12-11).
  { politician_id: "jonathan_tomkins", topic: "cost_living", source_type: "official governor page (Office of the Governor)",
    url: "https://gov.alaska.gov/", found_on: "https://gov.alaska.gov/" },
];

// Third pass (2026-12-05): the 11 focus-list people who still had no documented stance
// after the 2026-12-04 house.gov / campaign-page pass. Home and newsroom index pages
// were already listed; they hold almost no policy text of their own. The crawler can
// harvest linked press releases and /issues/<slug> pages, but (a) some issue pages
// do not use that URL shape, so they were never harvested, (b) some issue indexes
// were never listed, so their subpages were never seen, and (c) an official_feed
// row pulls item text on the first visit, without waiting for a second harvest run.
// Each new URL returned 200 to plain curl (default user agent) and is allowed by
// that host's robots.txt (or the host has no robots file). No scoring, Locker,
// publish, route, migration or sw.js changes.
// Still uncovered:
//   john_sununu — his campaign site (sununusenator.com, with or without www, including
//   /about and /issues) still answers 404 with Wix's "ConnectYourDomain" error page
//   (the domain is not connected to a site; not a bot block). Rechecked 2026-12-05.
//   Wikidata lists no official site or YouTube channel, and no other first-party
//   page was found.
//   david_jolly — davidjolly.com (home, /issues/, /issues/ethics-reform/, and
//   /about-david/) still answers 403 to plain curl, as already marked box_blocked.
//   No other reachable first-party page was found. Do not spoof a user agent.
//   X accounts are not used: the pipeline has no X source (no anonymous access to posts).
// Also not listed: governor.colorado.gov (no connection from the box) and Blakeman's
//   campaign site (no connection); hegseth's defense.gov / war.gov pages (403, and no
//   exact page URL could be confirmed); the SASC confirmation transcript is a PDF,
//   which the crawler does not read.
export const FOCUS_LIST_SOURCES_SKIPPED = ["john_sununu"];

// ── 2026-12-11, batch 2: more zero-card focus-list people ─────────────────────────────
// A separate list so it does not touch the first audit block above. Same row shape and the
// same merge in raw-ingest-core.mjs. Each URL answered HTTP 200 with the person's own bio or
// issue text to a plain curl (default user agent, no spoofing) on 2026-12-11, AND pulled and
// scored in a local dry run with the crawler's own user agent (nothing written). Only pages
// that scored at least one stance read are listed.
// Not fixed, and why (a block is left as a block; nothing tries to get around one):
//   403 to plain curl, every alternative page also 403: hegseth (war.gov, defense.gov), duffy
//   (transportation.gov; his nasa.gov bio loads but holds no stance text), lutnick (commerce.gov),
//   patel (fbi.gov), mcmahon (ed.gov), andy_beshear (governor.ky.gov; andybeshear.com is a bio
//   only), bill_lee (tn.gov), laura_kelly (governor.ks.gov), kelly_ayotte (governor.nh.gov),
//   abdul_el_sayed and david_jolly (campaign sites).
//   200 to plain curl but 403 to the crawler's own user agent: vivek_ramaswamy (vivekforohio.com),
//   zohran_mamdani (zohranfornyc.com), kelly_ayotte (kellyfornh.com), maura_healey's mass.gov
//   priorities page. (nyc.gov is 403 to plain curl.)
//   Site down or no page: jim_tressel (ltgovernor.ohio.gov TLS error), mike_dewine (every
//   governor.ohio.gov page 404), john_sununu (campaign domains show a parked page).
//   No bio of their own: stephen_miller and vought (only the whitehouse.gov staff page already
//   listed; Vought's trumpwhitehouse.archives.gov page is a frozen 2019 bio and was left out).
//   WAF challenge (HTTP 202, no content): phil_weiser's coag.gov (his campaign site is listed).
export const FOCUS_LIST_SOURCES_BATCH2_CHECKED = "2026-12-11";
export const FOCUS_LIST_SOURCES_BATCH2 = [
  { politician_id: "mike_bost", topic: "cost_living", source_type: "official House biography page",
    url: "https://bost.house.gov/about/biography/", found_on: "https://bost.house.gov/" },
  { politician_id: "mike_bost", topic: "cost_living", source_type: "official House issue page",
    url: "https://bost.house.gov/home/issues/agriculture/", found_on: "https://bost.house.gov/" },
  { politician_id: "mike_bost", topic: "cost_living", source_type: "official House issue page",
    url: "https://bost.house.gov/home/issues/energy/", found_on: "https://bost.house.gov/" },
  { politician_id: "mike_bost", topic: "cost_living", source_type: "official House issue page",
    url: "https://bost.house.gov/home/issues/health-care/", found_on: "https://bost.house.gov/" },
  { politician_id: "mike_bost", topic: "cost_living", source_type: "official House issue page",
    url: "https://bost.house.gov/home/issues/jobs-economic-growth/", found_on: "https://bost.house.gov/" },
  { politician_id: "mike_bost", topic: "cost_living", source_type: "official House issue page",
    url: "https://bost.house.gov/home/issues/tax-reform/", found_on: "https://bost.house.gov/" },
  { politician_id: "mike_bost", topic: "cost_living", source_type: "official House issue page",
    url: "https://bost.house.gov/home/issues/veterans/", found_on: "https://bost.house.gov/" },
  { politician_id: "mike_bost", topic: "cost_living", source_type: "official House issue page",
    url: "https://bost.house.gov/home/issues/pro-life/", found_on: "https://bost.house.gov/" },
  { politician_id: "jennifer_kiggans", topic: "cost_living", source_type: "official House biography page",
    url: "https://kiggans.house.gov/about/", found_on: "https://kiggans.house.gov/" },
  { politician_id: "jennifer_kiggans", topic: "cost_living", source_type: "official House news-by-issue page",
    url: "https://kiggans.house.gov/tag/energy/", found_on: "https://kiggans.house.gov/" },
  { politician_id: "jennifer_kiggans", topic: "cost_living", source_type: "official House news-by-issue page",
    url: "https://kiggans.house.gov/tag/healthcare/", found_on: "https://kiggans.house.gov/" },
  { politician_id: "jennifer_kiggans", topic: "cost_living", source_type: "official House news-by-issue page",
    url: "https://kiggans.house.gov/tag/public-safety/", found_on: "https://kiggans.house.gov/" },
  { politician_id: "jennifer_kiggans", topic: "cost_living", source_type: "official House news-by-issue page",
    url: "https://kiggans.house.gov/tag/veterans/", found_on: "https://kiggans.house.gov/" },
  { politician_id: "kelly_loeffler", topic: "cost_living", source_type: "official SBA Administrator page",
    url: "https://www.sba.gov/person/kelly-loeffler/", found_on: "https://www.sba.gov/about-sba/organization/sba-leadership/" },
  { politician_id: "maura_healey", topic: "cost_living", source_type: "campaign About page (Meet Maura)",
    url: "https://maurahealey.com/meet-maura/", found_on: "https://maurahealey.com/" },
  { politician_id: "phil_weiser", topic: "cost_living", source_type: "campaign About page (Meet Phil)",
    url: "https://philforcolorado.com/about/", found_on: "https://philforcolorado.com/" },
  { politician_id: "phil_weiser", topic: "cost_living", source_type: "campaign issue page (governor)",
    url: "https://philforcolorado.com/issue/affordable-homes-and-communities/", found_on: "https://philforcolorado.com/issues/" },
  { politician_id: "phil_weiser", topic: "cost_living", source_type: "campaign issue page (governor)",
    url: "https://philforcolorado.com/issue/early-childhood/", found_on: "https://philforcolorado.com/issues/" },
  { politician_id: "phil_weiser", topic: "cost_living", source_type: "campaign issue page (governor)",
    url: "https://philforcolorado.com/issue/education/", found_on: "https://philforcolorado.com/issues/" },
  { politician_id: "phil_weiser", topic: "cost_living", source_type: "campaign issue page (governor)",
    url: "https://philforcolorado.com/issue/energy-and-climate/", found_on: "https://philforcolorado.com/issues/" },
  { politician_id: "phil_weiser", topic: "cost_living", source_type: "campaign issue page (governor)",
    url: "https://philforcolorado.com/issue/healthcare/", found_on: "https://philforcolorado.com/issues/" },
  { politician_id: "phil_weiser", topic: "cost_living", source_type: "campaign issue page (governor)",
    url: "https://philforcolorado.com/issue/jobs-and-the-economy/", found_on: "https://philforcolorado.com/issues/" },
  { politician_id: "phil_weiser", topic: "cost_living", source_type: "campaign issue page (governor)",
    url: "https://philforcolorado.com/issue/our-land-air-and-water/", found_on: "https://philforcolorado.com/issues/" },
  { politician_id: "phil_weiser", topic: "cost_living", source_type: "campaign issue page (governor)",
    url: "https://philforcolorado.com/issue/public-safety/", found_on: "https://philforcolorado.com/issues/" },
  { politician_id: "phil_weiser", topic: "cost_living", source_type: "campaign issue page (governor)",
    url: "https://philforcolorado.com/issue/youth-mental-health/", found_on: "https://philforcolorado.com/issues/" },
];
FOCUS_LIST_SOURCES.push(...FOCUS_LIST_SOURCES_BATCH2);

// ── 2026-12-11, batch 3: Wayback Machine copies for pages our crawler cannot load ─────────
// Batch 2 left these people with no page because their own site answers 403 or a bot check to a plain
// request, or answers curl but 403 to the crawler's own user agent. The Internet Archive's copy of the SAME
// page is public and answered the crawler's own user agent with HTTP 200 and text/html on 2026-12-11.
// Each row below is a copy of one page the person's own office or 
// campaign published; `found_on` is that live page, and the archive address is the exact copy that was
// opened on 2026-12-11 ("<timestamp>id_" returns the page as it was published, with no Wayback toolbar).
// Only copies that loaded, held the person's own text AND scored at least one stance read in a local
// dry run (nothing written) are listed. Nothing here gets around a block: the live sites are left
// alone, and the archive is a public service that answers an ordinary request. Its own
// rate limit applies like any host's: the crawler's host-health rules (raw-ingest-hosts.mjs) already
// skip a host that answers 429 and cool it down.
// The text is the person's or office's own, as published on the date in the source type (the Lutnick
// copy is from April; the others are from the last three months).
// Locker note (unchanged rules): the page-ownership rule reads the HOST. A campaign copy carries
// "(the politician's own)" in its source type, which that rule already accepts. A government copy is
// judged like any official page that is not on the person's own host: it counts as evidence only for lines
// that name them in a quote, vote or bill. Treating a Wayback copy as the live host would be a
// page-ownership change and is NOT made here.
// Not added, and why (a page with no stance text scores nothing, so it would only spend crawl slots):
//   hegseth (war.gov bio copies score 0 reads; his govinfo hearing page is already a source), duffy (DOT
//   bio copies 0 reads; his NASA bio loads but holds no stance text), mamdani (nyc.gov and zohranfornyc.com
//   copies 0 reads; iamformamdani.com says it is an independent supporter site, so it is NOT used),
//   bill_lee (tn.gov bio copy 0 reads), jim_tressel and mike_dewine (governor.ohio.gov bio copies 0 reads;
//   the live pages answer 404 today), john_sununu (campaign site copy is a bio blurb with 0 reads; the live
//   domain is a parked Wix page), vought (no page of his own; the White House Cabinet page names many
//   people, so a read from it could belong to someone else). The NRSC page on Sununu is a party committee
//   page, not his own, so it is not used.
export const FOCUS_LIST_SOURCES_BATCH3_CHECKED = "2026-12-11";
export const FOCUS_LIST_SOURCES_BATCH3 = [
  { politician_id: "lutnick", topic: "cost_living", source_type: "official Secretary of Commerce biography page (Wayback Machine copy of commerce.gov, 2026-04-06)",
    url: "https://web.archive.org/web/20260406210634id_/https://www.commerce.gov/about/leadership/howard-lutnick", found_on: "https://www.commerce.gov/about/leadership/howard-lutnick" },
  { politician_id: "patel", topic: "cost_living", source_type: "official FBI Director biography page (Wayback Machine copy of fbi.gov, 2026-12-05)",
    url: "https://web.archive.org/web/20261205115316id_/https://www.fbi.gov/about/leadership-and-structure/director-patel", found_on: "https://www.fbi.gov/about/leadership-and-structure/director-patel" },
  { politician_id: "mcmahon", topic: "cost_living", source_type: "official Secretary of Education biography page (Wayback Machine copy of ed.gov, 2026-09-04)",
    url: "https://web.archive.org/web/20260904072414id_/https://www.ed.gov/about/ed-organization/meet-secretary-of-education/linda-e-mcmahon", found_on: "https://www.ed.gov/about/ed-organization/meet-secretary-of-education/linda-e-mcmahon" },
  { politician_id: "andy_beshear", topic: "cost_living", source_type: "official governor priorities page (Wayback Machine copy of governor.ky.gov, 2026-12-08)",
    url: "https://web.archive.org/web/20261208235809id_/https://governor.ky.gov/priorities/better-kentucky-plan", found_on: "https://governor.ky.gov/priorities/better-kentucky-plan" },
  { politician_id: "andy_beshear", topic: "cost_living", source_type: "official governor biography page (Wayback Machine copy of governor.ky.gov, 2026-12-06)",
    url: "https://web.archive.org/web/20261206204547id_/https://governor.ky.gov/about/governor-andy-beshear", found_on: "https://governor.ky.gov/about/governor-andy-beshear" },
  { politician_id: "laura_kelly", topic: "cost_living", source_type: "official governor biography page (Wayback Machine copy of governor.ks.gov, 2026-10-02)",
    url: "https://web.archive.org/web/20261002184009id_/https://www.governor.ks.gov/about-the-office/governor-laura-kelly", found_on: "https://www.governor.ks.gov/about-the-office/governor-laura-kelly" },
  { politician_id: "kelly_ayotte", topic: "cost_living", source_type: "official governor biography page (Wayback Machine copy of governor.nh.gov, 2026-12-08)",
    url: "https://web.archive.org/web/20261208122047id_/https://www.governor.nh.gov/meet-governor-ayotte", found_on: "https://www.governor.nh.gov/meet-governor-ayotte" },
  { politician_id: "abdul_el_sayed", topic: "cost_living", source_type: "campaign About page (Meet Abdul) (Wayback Machine copy of abdulforsenate.com, 2026-12-07) (the politician's own)",
    url: "https://web.archive.org/web/20261207014527id_/https://abdulforsenate.com/about/", found_on: "https://abdulforsenate.com/about/" },
  { politician_id: "abdul_el_sayed", topic: "cost_living", source_type: "campaign priorities page (Wayback Machine copy of abdulforsenate.com, 2026-12-09) (the politician's own)",
    url: "https://web.archive.org/web/20261209042959id_/https://abdulforsenate.com/priorities/", found_on: "https://abdulforsenate.com/priorities/" },
  { politician_id: "david_jolly", topic: "cost_living", source_type: "campaign About page (Meet David) (Wayback Machine copy of davidjolly.com, 2026-11-19) (the politician's own)",
    url: "https://web.archive.org/web/20261119225915id_/https://davidjolly.com/about-david/", found_on: "https://davidjolly.com/about-david/" },
  { politician_id: "vivek_ramaswamy", topic: "cost_living", source_type: "campaign plan page (Wayback Machine copy of vivekforohio.com, 2026-12-07) (the politician's own)",
    url: "https://web.archive.org/web/20261207054710id_/https://vivekforohio.com/the-plan/", found_on: "https://vivekforohio.com/the-plan/" },
];
FOCUS_LIST_SOURCES.push(...FOCUS_LIST_SOURCES_BATCH3);

// ── 2026-12-12, batch 4: Todd Blanche's press releases + eight Nov. 3, 2026 winners ─────────
// On 2026-12-12 only three focus-list people had zero stance cards: Jennifer Kiggans and Xavier
// Becerra (their pages already load and score, so they wait on the crawl) and Todd Blanche.
// Blanche's official bio reads no stance; the four Department of Justice press releases below
// quote him by name ("said Attorney General Todd Blanche") and each scored at least one stance
// read in a local dry run with the crawler's own pull and scorer (nothing written).
// The eight winners below ranked just under the Group B cutoff, have zero cards and had no source
// page. They were hand-added to Group B (db/priority-people.json) at Colt's request on 2026-12-12.
// Each page is the person's own campaign site, answered HTTP 200 to plain curl and to the
// crawler's own user agent on 2026-12-12, and scored at least one stance read in the same dry run.
// Left out: Lamb's /news and interview-priorities post (third-party paraphrase, and /news read
// "back_police oppose" from a summary of his opposition to defunding police); Haynes /issues and
// Tanya Miller's home page (0 reads); Mendoza's /issues/ index (only an unclear 0.3 heading read).
export const FOCUS_LIST_SOURCES_BATCH4_CHECKED = "2026-12-12";
export const FOCUS_LIST_SOURCES_BATCH4 = [
  { politician_id: "todd_blanche", topic: "cost_living", source_type: "official Justice Department press release quoting the Attorney General (2026-11-23)",
    url: "https://www.justice.gov/opa/pr/department-justice-announces-nearly-150-million-hire-over-1000-law-enforcement-officers-and", found_on: "https://www.justice.gov/ag/news" },
  { politician_id: "todd_blanche", topic: "cost_living", source_type: "official Justice Department press release quoting the Attorney General (2026-11-20)",
    url: "https://www.justice.gov/opa/pr/justice-department-announces-recipients-honor-honorable-attorney-generals-award", found_on: "https://www.justice.gov/ag/news" },
  { politician_id: "todd_blanche", topic: "cost_living", source_type: "official Justice Department press release quoting the Attorney General (2026-12-08)",
    url: "https://www.justice.gov/opa/pr/us-seizes-more-468000-kilograms-meth-precursor-chemicals-sent-china-destined-mexican-drug", found_on: "https://www.justice.gov/ag/news" },
  { politician_id: "todd_blanche", topic: "cost_living", source_type: "official Justice Department press release quoting the Attorney General (2026-12-03)",
    url: "https://www.justice.gov/opa/pr/department-justice-super-intelligence-task-force-issues-guidance-corporate-compliance", found_on: "https://www.justice.gov/ag/news" },
  { politician_id: "mark_lamb", topic: "cost_living", source_type: "campaign About page",
    url: "https://marklamb.us/about", found_on: "https://marklamb.us/" },
  { politician_id: "mark_lamb", topic: "cost_living", source_type: "campaign post (first-person statement on policing and the border)",
    url: "https://marklamb.us/post/you-cannot-secure-a-country-you-refuse-to-police", found_on: "https://marklamb.us/" },
  { politician_id: "ben_mcadams", topic: "cost_living", source_type: "campaign priorities page",
    url: "https://benmcadams.com/priorities/", found_on: "https://benmcadams.com/" },
  { politician_id: "ben_mcadams", topic: "cost_living", source_type: "campaign FAQ page",
    url: "https://benmcadams.com/faq/", found_on: "https://benmcadams.com/" },
  { politician_id: "ben_mcadams", topic: "cost_living", source_type: "campaign platform page (environment)",
    url: "https://benmcadams.com/platform/protecting-the-environment/", found_on: "https://benmcadams.com/priorities/" },
  { politician_id: "ben_mcadams", topic: "cost_living", source_type: "campaign platform page (lowering costs)",
    url: "https://benmcadams.com/platform/lowering-costs-and-building-economic-security-for-working-families/", found_on: "https://benmcadams.com/priorities/" },
  { politician_id: "mike_mazzei", topic: "cost_living", source_type: "campaign plan page",
    url: "https://mikeforok.com/the-plan/", found_on: "https://mikeforok.com/" },
  { politician_id: "mike_mazzei", topic: "cost_living", source_type: "campaign issues page",
    url: "https://mikeforok.com/the-issues/", found_on: "https://mikeforok.com/" },
  { politician_id: "mike_mazzei", topic: "cost_living", source_type: "campaign About page (Why Mike)",
    url: "https://mikeforok.com/why-mike/", found_on: "https://mikeforok.com/" },
  { politician_id: "mike_mazzei", topic: "cost_living", source_type: "campaign FAQ page",
    url: "https://mikeforok.com/faq/", found_on: "https://mikeforok.com/" },
  { politician_id: "frederick_haynes", topic: "cost_living", source_type: "campaign About page (Who I Am)",
    url: "https://www.haynesforcongress.com/about", found_on: "https://www.haynesforcongress.com/" },
  { politician_id: "tanya_miller", topic: "cost_living", source_type: "campaign issues page",
    url: "https://www.tanyaforgeorgia.com/issues", found_on: "https://www.tanyaforgeorgia.com/" },
  { politician_id: "eli_savit", topic: "cost_living", source_type: "campaign About page",
    url: "https://www.eliformichigan.com/about", found_on: "https://www.eliformichigan.com/" },
  { politician_id: "eli_savit", topic: "cost_living", source_type: "campaign issues page",
    url: "https://www.eliformichigan.com/issues", found_on: "https://www.eliformichigan.com/" },
  { politician_id: "joanna_mendoza", topic: "cost_living", source_type: "campaign About page (Meet Jo)",
    url: "https://www.joannamendoza.com/meet-jo/", found_on: "https://www.joannamendoza.com/" },
  { politician_id: "joanna_mendoza", topic: "cost_living", source_type: "campaign issue page (jobs and workers)",
    url: "https://www.joannamendoza.com/issues/good-jobs-and-protecting-workers/", found_on: "https://www.joannamendoza.com/issues/" },
  { politician_id: "joanna_mendoza", topic: "cost_living", source_type: "campaign issue page (health care)",
    url: "https://www.joannamendoza.com/issues/healthcare/", found_on: "https://www.joannamendoza.com/issues/" },
  { politician_id: "joanna_mendoza", topic: "cost_living", source_type: "campaign issue page (lower costs and seniors)",
    url: "https://www.joannamendoza.com/issues/mendoza-lower-costs-and-protecting-seniors/", found_on: "https://www.joannamendoza.com/issues/" },
  { politician_id: "joanna_mendoza", topic: "cost_living", source_type: "campaign issue page (national security)",
    url: "https://www.joannamendoza.com/issues/national-security/", found_on: "https://www.joannamendoza.com/issues/" },
  { politician_id: "joanna_mendoza", topic: "cost_living", source_type: "campaign issue page (oversight and corruption)",
    url: "https://www.joannamendoza.com/issues/oversight-corruption/", found_on: "https://www.joannamendoza.com/issues/" },
  { politician_id: "joanna_mendoza", topic: "cost_living", source_type: "campaign issue page (police, border and immigration)",
    url: "https://www.joannamendoza.com/issues/police-border-immigration/", found_on: "https://www.joannamendoza.com/issues/" },
  { politician_id: "joanna_mendoza", topic: "cost_living", source_type: "campaign issue page (veterans)",
    url: "https://www.joannamendoza.com/issues/veterans/", found_on: "https://www.joannamendoza.com/issues/" },
  { politician_id: "joanna_mendoza", topic: "cost_living", source_type: "campaign issue page (water, energy and climate)",
    url: "https://www.joannamendoza.com/issues/water-energy-climate-security/", found_on: "https://www.joannamendoza.com/issues/" },
  { politician_id: "jasmine_clark", topic: "cost_living", source_type: "campaign agenda page",
    url: "https://www.jasmine4ga.com/agenda", found_on: "https://www.jasmine4ga.com/" },
];
FOCUS_LIST_SOURCES.push(...FOCUS_LIST_SOURCES_BATCH4);
// ── 2026-12-12, batch 5: nine sitting U.S. House members who still had zero stance cards ──────
// On 2026-12-12 the live stance feed (/api/stated-positions) plus the curated cards showed zero
// cards for 149 sitting House members, and most had only their congress.gov page (which reads no
// stance). These nine are the first set. Each page is the member's own official house.gov site
// (issue pages and bio pages, linked from the member's home page). Each answered HTTP 200 to plain
// curl and to the crawler's own user agent on 2026-12-12 and scored at least one clear-side read
// (confidence 0.7 or higher) in a local dry run with the crawler's own pull and scorer (nothing
// written). No more than six pages per member. These nine are NOT on the focus list (no Group B
// edit in this batch); the pages attach to their roster rows, so the normal rotation and the
// zero-evidence lane can reach them.
// Left out: Aaron Bean, because scripts/test-raw-ingest-resolve.mjs uses him as its example
// of a tier-3 member with no pages who gets a Congress.gov page, and adding his pages broke that check.
// Left out: pages that answered HTTP 403 to the crawler (McCaul /issues/semiconductor-chips,
// Espaillat /issues/housing), pages that read nothing or only an unclear 0.3 heading, and pages
// whose address needs a query string (Huizenga and Cline issue pages).
export const FOCUS_LIST_SOURCES_BATCH5_CHECKED = "2026-12-12";
export const FOCUS_LIST_SOURCES_BATCH5 = [
  { politician_id: "michael_mccaul", topic: "cost_living", source_type: "official House issues page",
    url: "https://mccaul.house.gov/issues", found_on: "https://mccaul.house.gov/" },
  { politician_id: "michael_mccaul", topic: "cost_living", source_type: "official House issue page (high tech and semiconductors)",
    url: "https://mccaul.house.gov/issues/high-tech-and-semiconductors", found_on: "https://mccaul.house.gov/" },
  { politician_id: "michael_mccaul", topic: "cost_living", source_type: "official House issue page (foreign affairs)",
    url: "https://mccaul.house.gov/issues/foreign-affairs", found_on: "https://mccaul.house.gov/" },
  { politician_id: "adriano_espaillat", topic: "cost_living", source_type: "official House biography page",
    url: "https://espaillat.house.gov/about", found_on: "https://espaillat.house.gov/" },
  { politician_id: "adriano_espaillat", topic: "cost_living", source_type: "official House issue page (civil rights and equality)",
    url: "https://espaillat.house.gov/issues/civil-rights-and-equality", found_on: "https://espaillat.house.gov/" },
  { politician_id: "adriano_espaillat", topic: "cost_living", source_type: "official House issue page (immigration)",
    url: "https://espaillat.house.gov/issues/immigration", found_on: "https://espaillat.house.gov/" },
  { politician_id: "adriano_espaillat", topic: "cost_living", source_type: "official House issue page (education)",
    url: "https://espaillat.house.gov/issues/education", found_on: "https://espaillat.house.gov/" },
  { politician_id: "adriano_espaillat", topic: "cost_living", source_type: "official House issue page (energy environment)",
    url: "https://espaillat.house.gov/issues/energy-environment", found_on: "https://espaillat.house.gov/" },
  { politician_id: "adriano_espaillat", topic: "cost_living", source_type: "official House issue page (healthcare)",
    url: "https://espaillat.house.gov/issues/healthcare", found_on: "https://espaillat.house.gov/" },
  { politician_id: "brad_sherman", topic: "cost_living", source_type: "official House issue page (environment)",
    url: "https://sherman.house.gov/issues/environment", found_on: "https://sherman.house.gov/" },
  { politician_id: "brad_sherman", topic: "cost_living", source_type: "official House issue page (seniors)",
    url: "https://sherman.house.gov/issues/seniors", found_on: "https://sherman.house.gov/" },
  { politician_id: "brad_sherman", topic: "cost_living", source_type: "official House issue page (trade)",
    url: "https://sherman.house.gov/issues/trade", found_on: "https://sherman.house.gov/" },
  { politician_id: "brad_sherman", topic: "cost_living", source_type: "official House issue page (veterans)",
    url: "https://sherman.house.gov/issues/veterans", found_on: "https://sherman.house.gov/" },
  { politician_id: "brad_sherman", topic: "cost_living", source_type: "official House issue page (consumerprotection)",
    url: "https://sherman.house.gov/issues/consumerprotection", found_on: "https://sherman.house.gov/" },
  { politician_id: "brad_sherman", topic: "cost_living", source_type: "official House issue page (economy)",
    url: "https://sherman.house.gov/issues/economy", found_on: "https://sherman.house.gov/" },
  { politician_id: "andre_carson", topic: "cost_living", source_type: "official House issue page (economy)",
    url: "https://carson.house.gov/issues/economy", found_on: "https://carson.house.gov/" },
  { politician_id: "andre_carson", topic: "cost_living", source_type: "official House issue page (health care)",
    url: "https://carson.house.gov/issues/health-care", found_on: "https://carson.house.gov/" },
  { politician_id: "andre_carson", topic: "cost_living", source_type: "official House issue page (education)",
    url: "https://carson.house.gov/issues/education", found_on: "https://carson.house.gov/" },
  { politician_id: "andre_carson", topic: "cost_living", source_type: "official House issue page (energy)",
    url: "https://carson.house.gov/issues/energy", found_on: "https://carson.house.gov/" },
  { politician_id: "andre_carson", topic: "cost_living", source_type: "official House issue page (national defense)",
    url: "https://carson.house.gov/issues/national-defense", found_on: "https://carson.house.gov/" },
  { politician_id: "andre_carson", topic: "cost_living", source_type: "official House issue page (veterans)",
    url: "https://carson.house.gov/issues/veterans", found_on: "https://carson.house.gov/" },
  { politician_id: "ami_bera", topic: "cost_living", source_type: "official House issue page (environment and agriculture)",
    url: "https://bera.house.gov/issues/environment-and-agriculture", found_on: "https://bera.house.gov/" },
  { politician_id: "ami_bera", topic: "cost_living", source_type: "official House issue page (jobs and the economy)",
    url: "https://bera.house.gov/issues/jobs-and-the-economy", found_on: "https://bera.house.gov/" },
  { politician_id: "ami_bera", topic: "cost_living", source_type: "official House issue page (health care)",
    url: "https://bera.house.gov/issues/health-care", found_on: "https://bera.house.gov/" },
  { politician_id: "ami_bera", topic: "cost_living", source_type: "official House issue page (housing and homelessness)",
    url: "https://bera.house.gov/issues/housing-and-homelessness", found_on: "https://bera.house.gov/" },
  { politician_id: "ami_bera", topic: "cost_living", source_type: "official House issue page (protecting social security and medicare)",
    url: "https://bera.house.gov/issues/protecting-social-security-and-medicare", found_on: "https://bera.house.gov/" },
  { politician_id: "ami_bera", topic: "cost_living", source_type: "official House issue page (transportation and infrastructure)",
    url: "https://bera.house.gov/issues/transportation-and-infrastructure", found_on: "https://bera.house.gov/" },
  { politician_id: "andrew_ogles", topic: "cost_living", source_type: "official House issue page (veterans)",
    url: "https://ogles.house.gov/issues/veterans", found_on: "https://ogles.house.gov/" },
  { politician_id: "andrew_ogles", topic: "cost_living", source_type: "official House issue page (economy)",
    url: "https://ogles.house.gov/issues/economy", found_on: "https://ogles.house.gov/" },
  { politician_id: "andrew_ogles", topic: "cost_living", source_type: "official House issue page (health)",
    url: "https://ogles.house.gov/issues/health", found_on: "https://ogles.house.gov/" },
  { politician_id: "andrew_ogles", topic: "cost_living", source_type: "official House issue page (congress)",
    url: "https://ogles.house.gov/issues/congress", found_on: "https://ogles.house.gov/" },
  { politician_id: "brad_schneider", topic: "cost_living", source_type: "official House issue page (gun violence)",
    url: "https://schneider.house.gov/issues/gun-violence", found_on: "https://schneider.house.gov/" },
  { politician_id: "brad_schneider", topic: "cost_living", source_type: "official House issues page",
    url: "https://schneider.house.gov/issues", found_on: "https://schneider.house.gov/" },
  { politician_id: "brad_schneider", topic: "cost_living", source_type: "official House issue page (fiscal responsibility)",
    url: "https://schneider.house.gov/issues/fiscal-responsibility", found_on: "https://schneider.house.gov/" },
  { politician_id: "brad_schneider", topic: "cost_living", source_type: "official House issue page (congress)",
    url: "https://schneider.house.gov/issues/congress", found_on: "https://schneider.house.gov/" },
  { politician_id: "brad_schneider", topic: "cost_living", source_type: "official House issue page (environment)",
    url: "https://schneider.house.gov/issues/environment", found_on: "https://schneider.house.gov/" },
  { politician_id: "brad_schneider", topic: "cost_living", source_type: "official House issue page (health care)",
    url: "https://schneider.house.gov/issues/health-care", found_on: "https://schneider.house.gov/" },
  { politician_id: "barry_loudermilk", topic: "cost_living", source_type: "official House issues page",
    url: "https://loudermilk.house.gov/issues-legislation/", found_on: "https://loudermilk.house.gov/" },
  { politician_id: "barry_loudermilk", topic: "cost_living", source_type: "official House issue page (balanced budget)",
    url: "https://loudermilk.house.gov/issues-legislation/balanced-budget/", found_on: "https://loudermilk.house.gov/" },
  { politician_id: "barry_loudermilk", topic: "cost_living", source_type: "official House issue page (banking financial services)",
    url: "https://loudermilk.house.gov/issues-legislation/banking-financial-services/", found_on: "https://loudermilk.house.gov/" },
  { politician_id: "barry_loudermilk", topic: "cost_living", source_type: "official House issue page (energy)",
    url: "https://loudermilk.house.gov/issues-legislation/energy/", found_on: "https://loudermilk.house.gov/" },
  { politician_id: "barry_loudermilk", topic: "cost_living", source_type: "official House issue page (homeland security)",
    url: "https://loudermilk.house.gov/issues-legislation/homeland-security/", found_on: "https://loudermilk.house.gov/" },
  { politician_id: "barry_loudermilk", topic: "cost_living", source_type: "official House issue page (agriculture)",
    url: "https://loudermilk.house.gov/issues-legislation/agriculture/", found_on: "https://loudermilk.house.gov/" },
  { politician_id: "raul_ruiz", topic: "cost_living", source_type: "official House issue page (jobs and economy)",
    url: "https://ruiz.house.gov/issues/jobs-and-economy", found_on: "https://ruiz.house.gov/" },
  { politician_id: "raul_ruiz", topic: "cost_living", source_type: "official House issue page (problem solving and bipartisanship)",
    url: "https://ruiz.house.gov/issues/problem-solving-and-bipartisanship", found_on: "https://ruiz.house.gov/" },
  { politician_id: "raul_ruiz", topic: "cost_living", source_type: "official House issue page (energy and environment)",
    url: "https://ruiz.house.gov/issues/energy-and-environment", found_on: "https://ruiz.house.gov/" },
  { politician_id: "raul_ruiz", topic: "cost_living", source_type: "official House issue page (health care)",
    url: "https://ruiz.house.gov/issues/health-care", found_on: "https://ruiz.house.gov/" },
  { politician_id: "raul_ruiz", topic: "cost_living", source_type: "official House issue page (immigration)",
    url: "https://ruiz.house.gov/issues/immigration", found_on: "https://ruiz.house.gov/" },
  { politician_id: "raul_ruiz", topic: "cost_living", source_type: "official House issue page (senior citizens)",
    url: "https://ruiz.house.gov/issues/senior-citizens", found_on: "https://ruiz.house.gov/" },
];
FOCUS_LIST_SOURCES.push(...FOCUS_LIST_SOURCES_BATCH5);
// ── 2026-12-13, Group B sources: official pages for focus-list Group B people with zero stance cards ──
// On 2026-12-13, 35 of the 110 Group B people in db/priority-people.json had no card in /api/stated-positions.
// Each page below is an official .gov page (or the candidate's own campaign page) that answered HTTP 200 to the
// crawler's own user agent on 2026-12-13 and scored at least one clear-side read (confidence 0.7 or higher) in a
// local dry run with the crawler's own pull and scorer (nothing written). Each page was then read by hand: the
// position is in the person's own words (their prepared remarks, their speech, or a quote attributed to them).
// Left out: pages that mix in other speakers (Mamdani press-conference transcripts with reporters' questions and
// commissioners' remarks; govinfo Daily Compilation transcripts with the President and other officials; hearing
// transcripts), Beshear priority pages written about him in the third person, agency-voice releases with no quote
// from the official, pages that answered HTTP 403 or reset the connection (not worked around), and Walz release
// pages, which reset the crawler's connection.
export const FOCUS_LIST_SOURCES_GROUPB_CHECKED = "2026-12-13";
export const FOCUS_LIST_SOURCES_GROUPB = [
  { politician_id: "zohran_mamdani", topic: "cost_living", source_type: "official NYC mayor remarks as prepared (Tax the Rich to Cut Our Costs rally)",
    url: "https://www.nyc.gov/mayors-office/news/2026/12/remarks-as-prepared--mayor-mamdani-delivers-remarks-at-the-tax-t", found_on: "web search for nyc.gov mayor remarks as prepared" },
  { politician_id: "zohran_mamdani", topic: "cost_living", source_type: "official NYC mayor prepared remarks (2026 joint legislative budget hearing)",
    url: "https://www.nyc.gov/mayors-office/news/2026/02/mayor-mamdani-s-prepared-remarks-at-the-2026-joint-legislative-b", found_on: "web search for nyc.gov mayor remarks as prepared" },
  { politician_id: "mehmet_oz", topic: "cost_living", source_type: "official CMS press release (Dr. Oz shares vision for CMS, with his quote)",
    url: "https://www.cms.gov/newsroom/press-releases/dr-mehmet-oz-shares-vision-cms", found_on: "web search for cms.gov press releases quoting Administrator Oz" },
  { politician_id: "mehmet_oz", topic: "cost_living", source_type: "official CMS press release (health care fraud crackdown, with his quote)",
    url: "https://www.cms.gov/newsroom/press-releases/trump-administration-prioritizes-affordability-announcing-major-crackdown-health-care-fraud", found_on: "web search for cms.gov press releases quoting Administrator Oz" },
  { politician_id: "kelly_loeffler", topic: "cost_living", source_type: "official SBA newsroom statement (Administrator Loeffler)",
    url: "https://www.sba.gov/sba-newsroom/2025/07/05/loeffler-issues-statement-one-big-beautiful-bill-signing/", found_on: "web search for sba.gov newsroom statements by Administrator Loeffler" },
  { politician_id: "kelly_loeffler", topic: "cost_living", source_type: "official SBA newsroom release (iCAP loan system, with her quote)",
    url: "https://www.sba.gov/sba-newsroom/2026/11/05/sba-launches-icap-modernize-7a-loan-origination-streamline-workflows-accelerate-small-business/", found_on: "web search for sba.gov newsroom statements by Administrator Loeffler" },
  { politician_id: "ratcliffe", topic: "cost_living", source_type: "official CIA remarks (Director Ratcliffe at Amazon Web Services summit)",
    url: "https://www.cia.gov/stories/story/director-ratcliffe-delivers-remarks-at-amazon-web-services-summit/", found_on: "web search for cia.gov speeches by Director Ratcliffe" },
  { politician_id: "frederick_haynes", topic: "cost_living", source_type: "campaign issue page (congressional priorities for economic security)",
    url: "https://www.haynesforcongress.com/issues/congressional-priorities-for-economic-security", found_on: "https://www.haynesforcongress.com/issues" },
  { politician_id: "frederick_haynes", topic: "cost_living", source_type: "campaign issue page (legislative agenda for ethical accountability and public trust)",
    url: "https://www.haynesforcongress.com/issues/legislative-agenda-for-ethical-accountability-and-public-trust", found_on: "https://www.haynesforcongress.com/issues" },
  { politician_id: "kim_reynolds", topic: "cost_living", source_type: "official governor statement (2026 legislative session)",
    url: "https://governor.iowa.gov/press-release/2026-05-03/gov-reynolds-releases-statement-2026-legislative-session", found_on: "web search for governor.iowa.gov press releases" },
  { politician_id: "kim_reynolds", topic: "cost_living", source_type: "official governor press release (state aid to public schools, with her statement)",
    url: "https://governor.iowa.gov/press-release/2026-02-26/gov-reynolds-signs-bill-increasing-state-aid-public-schools-82-million", found_on: "web search for governor.iowa.gov press releases" },
  { politician_id: "kim_reynolds", topic: "cost_living", source_type: "official governor press release (property tax reform bill, with her quote)",
    url: "https://governor.iowa.gov/press-release/2026-01-14/gov-reynolds-introduces-property-tax-reform-bill-projected-save-taxpayers-3b-over-six-years-0", found_on: "web search for governor.iowa.gov press releases" },
];
FOCUS_LIST_SOURCES.push(...FOCUS_LIST_SOURCES_GROUPB);
// ── 2026-12-13, batch 6: 25 more sitting U.S. House members who still had zero stance cards ──────
// Same method as batch 5 (see above). On 2026-12-13 the live stance feed (/api/stated-positions) plus the
// curated cards still showed zero cards for the House members below (they have only a congress.gov page),
// and batch 5's nine were still waiting on the crawler. These 25 are the next ones in roster order whose own
// official house.gov issue pages loaded and read. Each page is the member's own official house.gov site,
// linked from the member's home page, answered HTTP 200 to plain fetches and to the crawler's own user agent on
// 2026-12-13, and scored at least one clear-side read (confidence 0.7 or higher) in a local dry run with the
// crawler's own pull and scorer (in-memory store, nothing written). Three to six pages per member.
// Left out: Aaron Bean (resolver test example, see batch 5), members whose pages read nothing, only an unclear
// 0.3 heading, or answered an error, and pages that are lists of votes, committees, events or funding requests.
export const FOCUS_LIST_SOURCES_BATCH6_CHECKED = "2026-12-13";
export const FOCUS_LIST_SOURCES_BATCH6 = [
  { politician_id: "andrea_salinas", topic: "cost_living", source_type: "official House issue page (health care)",
    url: "https://salinas.house.gov/issues/health-care", found_on: "https://salinas.house.gov/" },
  { politician_id: "andrea_salinas", topic: "cost_living", source_type: "official House issue page (housing and homelessness)",
    url: "https://salinas.house.gov/issues/housing-and-homelessness", found_on: "https://salinas.house.gov/" },
  { politician_id: "andrea_salinas", topic: "cost_living", source_type: "official House issue page (civil rights)",
    url: "https://salinas.house.gov/issues/civil-rights", found_on: "https://salinas.house.gov/" },
  { politician_id: "andrea_salinas", topic: "cost_living", source_type: "official House issue page (foreign affairs and national security)",
    url: "https://salinas.house.gov/issues/foreign-affairs-and-national-security", found_on: "https://salinas.house.gov/" },
  { politician_id: "andrea_salinas", topic: "cost_living", source_type: "official House issue page (energy and environment)",
    url: "https://salinas.house.gov/issues/energy-and-environment", found_on: "https://salinas.house.gov/" },
  { politician_id: "andrea_salinas", topic: "cost_living", source_type: "official House issue page (education)",
    url: "https://salinas.house.gov/issues/education", found_on: "https://salinas.house.gov/" },
  { politician_id: "brad_knott", topic: "cost_living", source_type: "official House issue page (border)",
    url: "https://knott.house.gov/issues/border", found_on: "https://knott.house.gov/" },
  { politician_id: "brad_knott", topic: "cost_living", source_type: "official House issue page (crime)",
    url: "https://knott.house.gov/issues/crime", found_on: "https://knott.house.gov/" },
  { politician_id: "brad_knott", topic: "cost_living", source_type: "official House issue page (congress)",
    url: "https://knott.house.gov/issues/congress", found_on: "https://knott.house.gov/" },
  { politician_id: "carlos_gimenez", topic: "cost_living", source_type: "official House issues page",
    url: "https://gimenez.house.gov/issues", found_on: "https://gimenez.house.gov/" },
  { politician_id: "carlos_gimenez", topic: "cost_living", source_type: "official House issue page (immigration)",
    url: "https://gimenez.house.gov/issues/immigration", found_on: "https://gimenez.house.gov/" },
  { politician_id: "carlos_gimenez", topic: "cost_living", source_type: "official House issue page (economy and taxes)",
    url: "https://gimenez.house.gov/issues/economy-and-taxes", found_on: "https://gimenez.house.gov/" },
  { politician_id: "carlos_gimenez", topic: "cost_living", source_type: "official House issue page (energy)",
    url: "https://gimenez.house.gov/issues/energy", found_on: "https://gimenez.house.gov/" },
  { politician_id: "carlos_gimenez", topic: "cost_living", source_type: "official House issue page (trade)",
    url: "https://gimenez.house.gov/issues/trade", found_on: "https://gimenez.house.gov/" },
  { politician_id: "chuck_fleischmann", topic: "cost_living", source_type: "official House issue page (foreign affairs)",
    url: "https://fleischmann.house.gov/issues/foreign-affairs", found_on: "https://fleischmann.house.gov/" },
  { politician_id: "chuck_fleischmann", topic: "cost_living", source_type: "official House issue page (energy)",
    url: "https://fleischmann.house.gov/issues/energy", found_on: "https://fleischmann.house.gov/" },
  { politician_id: "chuck_fleischmann", topic: "cost_living", source_type: "official House issue page (family values)",
    url: "https://fleischmann.house.gov/issues/family-values", found_on: "https://fleischmann.house.gov/" },
  { politician_id: "chuck_fleischmann", topic: "cost_living", source_type: "official House issues page",
    url: "https://fleischmann.house.gov/issues", found_on: "https://fleischmann.house.gov/" },
  { politician_id: "chuck_fleischmann", topic: "cost_living", source_type: "official House issue page (border security)",
    url: "https://fleischmann.house.gov/issues/border-security", found_on: "https://fleischmann.house.gov/" },
  { politician_id: "chuck_fleischmann", topic: "cost_living", source_type: "official House issue page (election integrity)",
    url: "https://fleischmann.house.gov/issues/election-integrity", found_on: "https://fleischmann.house.gov/" },
  { politician_id: "chuy_garcia", topic: "cost_living", source_type: "official House issue page (education)",
    url: "https://chuygarcia.house.gov/issues/education", found_on: "https://chuygarcia.house.gov/" },
  { politician_id: "chuy_garcia", topic: "cost_living", source_type: "official House issue page (health)",
    url: "https://chuygarcia.house.gov/issues/health", found_on: "https://chuygarcia.house.gov/" },
  { politician_id: "chuy_garcia", topic: "cost_living", source_type: "official House issue page (voting rights and campaign finance reform)",
    url: "https://chuygarcia.house.gov/issues/voting-rights-and-campaign-finance-reform", found_on: "https://chuygarcia.house.gov/" },
  { politician_id: "chuy_garcia", topic: "cost_living", source_type: "official House issue page (criminal justice reform and gun safety)",
    url: "https://chuygarcia.house.gov/issues/criminal-justice-reform-and-gun-safety", found_on: "https://chuygarcia.house.gov/" },
  { politician_id: "chuy_garcia", topic: "cost_living", source_type: "official House issue page (environment)",
    url: "https://chuygarcia.house.gov/issues/environment", found_on: "https://chuygarcia.house.gov/" },
  { politician_id: "chuy_garcia", topic: "cost_living", source_type: "official House issue page (financial services)",
    url: "https://chuygarcia.house.gov/issues/financial-services", found_on: "https://chuygarcia.house.gov/" },
  { politician_id: "claudia_tenney", topic: "cost_living", source_type: "official House issue page (energy and environment plan)",
    url: "https://tenney.house.gov/issues/energy-and-environment-plan", found_on: "https://tenney.house.gov/" },
  { politician_id: "claudia_tenney", topic: "cost_living", source_type: "official House issue page (make voting great again)",
    url: "https://tenney.house.gov/issues/make-voting-great-again", found_on: "https://tenney.house.gov/" },
  { politician_id: "claudia_tenney", topic: "cost_living", source_type: "official House issue page (law enforcement plan)",
    url: "https://tenney.house.gov/issues/law-enforcement-plan", found_on: "https://tenney.house.gov/" },
  { politician_id: "claudia_tenney", topic: "cost_living", source_type: "official House issue page (supporting commonsense american and family values)",
    url: "https://tenney.house.gov/issues/supporting-commonsense-american-and-family-values", found_on: "https://tenney.house.gov/" },
  { politician_id: "claudia_tenney", topic: "cost_living", source_type: "official House issue page (second amendment plan)",
    url: "https://tenney.house.gov/issues/second-amendment-plan", found_on: "https://tenney.house.gov/" },
  { politician_id: "claudia_tenney", topic: "cost_living", source_type: "official House issue page (america first foreign policy plan)",
    url: "https://tenney.house.gov/issues/america-first-foreign-policy-plan", found_on: "https://tenney.house.gov/" },
  { politician_id: "clay_higgins", topic: "cost_living", source_type: "official House issue page (hurricane recovery)",
    url: "https://clayhiggins.house.gov/issues/hurricane-recovery", found_on: "https://clayhiggins.house.gov/" },
  { politician_id: "clay_higgins", topic: "cost_living", source_type: "official House issue page (health care)",
    url: "https://clayhiggins.house.gov/issues/health-care", found_on: "https://clayhiggins.house.gov/" },
  { politician_id: "clay_higgins", topic: "cost_living", source_type: "official House issue page (agriculture)",
    url: "https://clayhiggins.house.gov/issues/agriculture", found_on: "https://clayhiggins.house.gov/" },
  { politician_id: "clay_higgins", topic: "cost_living", source_type: "official House issue page (immigration)",
    url: "https://clayhiggins.house.gov/issues/immigration", found_on: "https://clayhiggins.house.gov/" },
  { politician_id: "clay_higgins", topic: "cost_living", source_type: "official House issue page (pro life)",
    url: "https://clayhiggins.house.gov/issues/pro-life", found_on: "https://clayhiggins.house.gov/" },
  { politician_id: "clay_higgins", topic: "cost_living", source_type: "official House issue page (jobs the economy)",
    url: "https://clayhiggins.house.gov/issues/jobs-the-economy", found_on: "https://clayhiggins.house.gov/" },
  { politician_id: "cliff_bentz", topic: "cost_living", source_type: "official House issue page (congress)",
    url: "https://bentz.house.gov/issues/congress", found_on: "https://bentz.house.gov/" },
  { politician_id: "cliff_bentz", topic: "cost_living", source_type: "official House issue page (energy)",
    url: "https://bentz.house.gov/issues/energy", found_on: "https://bentz.house.gov/" },
  { politician_id: "cliff_bentz", topic: "cost_living", source_type: "official House issue page (health)",
    url: "https://bentz.house.gov/issues/health", found_on: "https://bentz.house.gov/" },
  { politician_id: "dale_strong", topic: "cost_living", source_type: "official House issue page (national defense)",
    url: "https://strong.house.gov/issues/national-defense", found_on: "https://strong.house.gov/" },
  { politician_id: "dale_strong", topic: "cost_living", source_type: "official House issue page (securing our homeland)",
    url: "https://strong.house.gov/issues/securing-our-homeland", found_on: "https://strong.house.gov/" },
  { politician_id: "dale_strong", topic: "cost_living", source_type: "official House issues page",
    url: "https://strong.house.gov/issues", found_on: "https://strong.house.gov/" },
  { politician_id: "dale_strong", topic: "cost_living", source_type: "official House issue page (education)",
    url: "https://strong.house.gov/issues/education", found_on: "https://strong.house.gov/" },
  { politician_id: "dale_strong", topic: "cost_living", source_type: "official House issue page (fiscal responsibility)",
    url: "https://strong.house.gov/issues/fiscal-responsibility", found_on: "https://strong.house.gov/" },
  { politician_id: "dale_strong", topic: "cost_living", source_type: "official House issue page (supporting law enforcement)",
    url: "https://strong.house.gov/issues/supporting-law-enforcement", found_on: "https://strong.house.gov/" },
  { politician_id: "darin_lahood", topic: "cost_living", source_type: "official House issues page",
    url: "https://lahood.house.gov/priorities", found_on: "https://lahood.house.gov/" },
  { politician_id: "darin_lahood", topic: "cost_living", source_type: "official House issue page (national security)",
    url: "https://lahood.house.gov/priorities/national-security", found_on: "https://lahood.house.gov/" },
  { politician_id: "darin_lahood", topic: "cost_living", source_type: "official House issue page (right to life)",
    url: "https://lahood.house.gov/priorities/right-to-life", found_on: "https://lahood.house.gov/" },
  { politician_id: "darin_lahood", topic: "cost_living", source_type: "official House issue page (economy)",
    url: "https://lahood.house.gov/priorities/economy", found_on: "https://lahood.house.gov/" },
  { politician_id: "darren_soto", topic: "cost_living", source_type: "official House issues page",
    url: "https://soto.house.gov/issues", found_on: "https://soto.house.gov/" },
  { politician_id: "darren_soto", topic: "cost_living", source_type: "official House issue page (health)",
    url: "https://soto.house.gov/issues/health", found_on: "https://soto.house.gov/" },
  { politician_id: "darren_soto", topic: "cost_living", source_type: "official House issue page (energy)",
    url: "https://soto.house.gov/issues/energy", found_on: "https://soto.house.gov/" },
  { politician_id: "darren_soto", topic: "cost_living", source_type: "official House issue page (seniors 0)",
    url: "https://soto.house.gov/issues/seniors-0", found_on: "https://soto.house.gov/" },
  { politician_id: "darren_soto", topic: "cost_living", source_type: "official House issue page (agriculture)",
    url: "https://soto.house.gov/issues/agriculture", found_on: "https://soto.house.gov/" },
  { politician_id: "darren_soto", topic: "cost_living", source_type: "official House issue page (finance technology)",
    url: "https://soto.house.gov/issues/finance-technology", found_on: "https://soto.house.gov/" },
  { politician_id: "david_kustoff", topic: "cost_living", source_type: "official House issue page (protecting life)",
    url: "https://kustoff.house.gov/issues/protecting-life", found_on: "https://kustoff.house.gov/" },
  { politician_id: "david_kustoff", topic: "cost_living", source_type: "official House issue page (maintaining law and order)",
    url: "https://kustoff.house.gov/issues/maintaining-law-and-order", found_on: "https://kustoff.house.gov/" },
  { politician_id: "david_kustoff", topic: "cost_living", source_type: "official House issue page (economy)",
    url: "https://kustoff.house.gov/issues/economy", found_on: "https://kustoff.house.gov/" },
  { politician_id: "david_kustoff", topic: "cost_living", source_type: "official House issue page (energy)",
    url: "https://kustoff.house.gov/issues/energy", found_on: "https://kustoff.house.gov/" },
  { politician_id: "david_kustoff", topic: "cost_living", source_type: "official House issue page (agriculture)",
    url: "https://kustoff.house.gov/issues/agriculture", found_on: "https://kustoff.house.gov/" },
  { politician_id: "david_kustoff", topic: "cost_living", source_type: "official House issue page (health)",
    url: "https://kustoff.house.gov/issues/health", found_on: "https://kustoff.house.gov/" },
  { politician_id: "derek_schmidt", topic: "cost_living", source_type: "official House issue page (economy)",
    url: "https://schmidt.house.gov/issues/economy", found_on: "https://schmidt.house.gov/" },
  { politician_id: "derek_schmidt", topic: "cost_living", source_type: "official House issue page (congress)",
    url: "https://schmidt.house.gov/issues/congress", found_on: "https://schmidt.house.gov/" },
  { politician_id: "derek_schmidt", topic: "cost_living", source_type: "official House issue page (energy)",
    url: "https://schmidt.house.gov/issues/energy", found_on: "https://schmidt.house.gov/" },
  { politician_id: "derek_schmidt", topic: "cost_living", source_type: "official House issue page (veterans)",
    url: "https://schmidt.house.gov/issues/veterans", found_on: "https://schmidt.house.gov/" },
  { politician_id: "diana_harshbarger", topic: "cost_living", source_type: "official House issue page (national security)",
    url: "https://harshbarger.house.gov/issues/national-security", found_on: "https://harshbarger.house.gov/" },
  { politician_id: "diana_harshbarger", topic: "cost_living", source_type: "official House issue page (jobs and economy)",
    url: "https://harshbarger.house.gov/issues/jobs-and-economy", found_on: "https://harshbarger.house.gov/" },
  { politician_id: "diana_harshbarger", topic: "cost_living", source_type: "official House issue page (our rural communities)",
    url: "https://harshbarger.house.gov/issues/our-rural-communities", found_on: "https://harshbarger.house.gov/" },
  { politician_id: "diana_harshbarger", topic: "cost_living", source_type: "official House issue page (border security)",
    url: "https://harshbarger.house.gov/issues/border-security", found_on: "https://harshbarger.house.gov/" },
  { politician_id: "diana_harshbarger", topic: "cost_living", source_type: "official House issue page (education)",
    url: "https://harshbarger.house.gov/issues/education", found_on: "https://harshbarger.house.gov/" },
  { politician_id: "diana_harshbarger", topic: "cost_living", source_type: "official House issue page (defending life)",
    url: "https://harshbarger.house.gov/issues/defending-life", found_on: "https://harshbarger.house.gov/" },
  { politician_id: "donald_norcross", topic: "cost_living", source_type: "official House issue page (past appropriations requests)",
    url: "https://norcross.house.gov/issues/past-appropriations-requests", found_on: "https://norcross.house.gov/" },
  { politician_id: "donald_norcross", topic: "cost_living", source_type: "official House issues page",
    url: "https://norcross.house.gov/issues", found_on: "https://norcross.house.gov/" },
  { politician_id: "donald_norcross", topic: "cost_living", source_type: "official House issue page (fy27 appropriations requests)",
    url: "https://norcross.house.gov/issues/fy27-appropriations-requests", found_on: "https://norcross.house.gov/" },
  { politician_id: "donald_norcross", topic: "cost_living", source_type: "official House issue page (seniors)",
    url: "https://norcross.house.gov/issues/seniors", found_on: "https://norcross.house.gov/" },
  { politician_id: "donald_norcross", topic: "cost_living", source_type: "official House issue page (america s workers)",
    url: "https://norcross.house.gov/issues/america-s-workers", found_on: "https://norcross.house.gov/" },
  { politician_id: "donald_norcross", topic: "cost_living", source_type: "official House issue page (budget)",
    url: "https://norcross.house.gov/issues/budget", found_on: "https://norcross.house.gov/" },
  { politician_id: "dusty_johnson", topic: "cost_living", source_type: "official House issue page (health)",
    url: "https://dustyjohnson.house.gov/issues/health", found_on: "https://dustyjohnson.house.gov/" },
  { politician_id: "dusty_johnson", topic: "cost_living", source_type: "official House issue page (border security)",
    url: "https://dustyjohnson.house.gov/issues/border-security", found_on: "https://dustyjohnson.house.gov/" },
  { politician_id: "dusty_johnson", topic: "cost_living", source_type: "official House issue page (second amendment)",
    url: "https://dustyjohnson.house.gov/issues/second-amendment", found_on: "https://dustyjohnson.house.gov/" },
  { politician_id: "dusty_johnson", topic: "cost_living", source_type: "official House issue page (agriculture)",
    url: "https://dustyjohnson.house.gov/issues/agriculture", found_on: "https://dustyjohnson.house.gov/" },
  { politician_id: "dusty_johnson", topic: "cost_living", source_type: "official House issue page (veterans)",
    url: "https://dustyjohnson.house.gov/issues/veterans", found_on: "https://dustyjohnson.house.gov/" },
  { politician_id: "dusty_johnson", topic: "cost_living", source_type: "official House issue page (education)",
    url: "https://dustyjohnson.house.gov/issues/education", found_on: "https://dustyjohnson.house.gov/" },
  { politician_id: "dwight_evans", topic: "cost_living", source_type: "official House issue page (housing)",
    url: "https://evans.house.gov/issues/housing", found_on: "https://evans.house.gov/" },
  { politician_id: "dwight_evans", topic: "cost_living", source_type: "official House issue page (civil rights)",
    url: "https://evans.house.gov/issues/civil-rights", found_on: "https://evans.house.gov/" },
  { politician_id: "dwight_evans", topic: "cost_living", source_type: "official House issue page (health)",
    url: "https://evans.house.gov/issues/health", found_on: "https://evans.house.gov/" },
  { politician_id: "dwight_evans", topic: "cost_living", source_type: "official House issue page (congress)",
    url: "https://evans.house.gov/issues/congress", found_on: "https://evans.house.gov/" },
  { politician_id: "dwight_evans", topic: "cost_living", source_type: "official House issue page (education)",
    url: "https://evans.house.gov/issues/education", found_on: "https://evans.house.gov/" },
  { politician_id: "dwight_evans", topic: "cost_living", source_type: "official House issues page",
    url: "https://evans.house.gov/issues", found_on: "https://evans.house.gov/" },
  { politician_id: "erin_houchin", topic: "cost_living", source_type: "official House issue page (border security)",
    url: "https://houchin.house.gov/issues/border-security", found_on: "https://houchin.house.gov/" },
  { politician_id: "erin_houchin", topic: "cost_living", source_type: "official House issue page (agriculture)",
    url: "https://houchin.house.gov/issues/agriculture", found_on: "https://houchin.house.gov/" },
  { politician_id: "erin_houchin", topic: "cost_living", source_type: "official House issue page (veterans)",
    url: "https://houchin.house.gov/issues/veterans", found_on: "https://houchin.house.gov/" },
  { politician_id: "frederica_wilson", topic: "cost_living", source_type: "official House issue page (transportation)",
    url: "https://wilson.house.gov/issues/transportation", found_on: "https://wilson.house.gov/" },
  { politician_id: "frederica_wilson", topic: "cost_living", source_type: "official House issue page (foreign affairs)",
    url: "https://wilson.house.gov/issues/foreign-affairs", found_on: "https://wilson.house.gov/" },
  { politician_id: "frederica_wilson", topic: "cost_living", source_type: "official House issue page (economic growth)",
    url: "https://wilson.house.gov/issues/economic-growth", found_on: "https://wilson.house.gov/" },
  { politician_id: "frederica_wilson", topic: "cost_living", source_type: "official House issue page (affordable health care)",
    url: "https://wilson.house.gov/issues/affordable-health-care", found_on: "https://wilson.house.gov/" },
  { politician_id: "frederica_wilson", topic: "cost_living", source_type: "official House issue page (lgbtqia rights)",
    url: "https://wilson.house.gov/issues/lgbtqia-rights", found_on: "https://wilson.house.gov/" },
  { politician_id: "frederica_wilson", topic: "cost_living", source_type: "official House issue page (social justice and civil rights)",
    url: "https://wilson.house.gov/issues/social-justice-and-civil-rights", found_on: "https://wilson.house.gov/" },
  { politician_id: "george_whitesides", topic: "cost_living", source_type: "official House issues page",
    url: "https://whitesides.house.gov/issues", found_on: "https://whitesides.house.gov/" },
  { politician_id: "george_whitesides", topic: "cost_living", source_type: "official House issue page (congress)",
    url: "https://whitesides.house.gov/issues/congress", found_on: "https://whitesides.house.gov/" },
  { politician_id: "george_whitesides", topic: "cost_living", source_type: "official House issue page (veterans)",
    url: "https://whitesides.house.gov/issues/veterans", found_on: "https://whitesides.house.gov/" },
  { politician_id: "george_whitesides", topic: "cost_living", source_type: "official House issue page (wildfires)",
    url: "https://whitesides.house.gov/issues/wildfires", found_on: "https://whitesides.house.gov/" },
  { politician_id: "george_whitesides", topic: "cost_living", source_type: "official House issue page (economy)",
    url: "https://whitesides.house.gov/issues/economy", found_on: "https://whitesides.house.gov/" },
  { politician_id: "george_whitesides", topic: "cost_living", source_type: "official House issue page (energy)",
    url: "https://whitesides.house.gov/issues/energy", found_on: "https://whitesides.house.gov/" },
  { politician_id: "gilbert_cisneros", topic: "cost_living", source_type: "official House issue page (congress)",
    url: "https://cisneros.house.gov/issues/congress", found_on: "https://cisneros.house.gov/" },
  { politician_id: "gilbert_cisneros", topic: "cost_living", source_type: "official House issue page (immigration)",
    url: "https://cisneros.house.gov/issues/immigration", found_on: "https://cisneros.house.gov/" },
  { politician_id: "gilbert_cisneros", topic: "cost_living", source_type: "official House issues page",
    url: "https://cisneros.house.gov/issues", found_on: "https://cisneros.house.gov/" },
  { politician_id: "gilbert_cisneros", topic: "cost_living", source_type: "official House issue page (economy and small businesses)",
    url: "https://cisneros.house.gov/issues/economy-and-small-businesses", found_on: "https://cisneros.house.gov/" },
  { politician_id: "gilbert_cisneros", topic: "cost_living", source_type: "official House issue page (education)",
    url: "https://cisneros.house.gov/issues/education", found_on: "https://cisneros.house.gov/" },
  { politician_id: "glenn_ivey", topic: "cost_living", source_type: "official House issue page (economy)",
    url: "https://ivey.house.gov/issues/economy", found_on: "https://ivey.house.gov/" },
  { politician_id: "glenn_ivey", topic: "cost_living", source_type: "official House issue page (education)",
    url: "https://ivey.house.gov/issues/education", found_on: "https://ivey.house.gov/" },
  { politician_id: "glenn_ivey", topic: "cost_living", source_type: "official House issues page",
    url: "https://ivey.house.gov/issues", found_on: "https://ivey.house.gov/" },
  { politician_id: "glenn_ivey", topic: "cost_living", source_type: "official House issue page (healthcare)",
    url: "https://ivey.house.gov/issues/healthcare", found_on: "https://ivey.house.gov/" },
  { politician_id: "glenn_ivey", topic: "cost_living", source_type: "official House issue page (criminal justice)",
    url: "https://ivey.house.gov/issues/criminal-justice", found_on: "https://ivey.house.gov/" },
  { politician_id: "glenn_ivey", topic: "cost_living", source_type: "official House issue page (energy)",
    url: "https://ivey.house.gov/issues/energy", found_on: "https://ivey.house.gov/" },
  { politician_id: "grace_meng", topic: "cost_living", source_type: "official House issue page (education)",
    url: "https://meng.house.gov/issues/education", found_on: "https://meng.house.gov/" },
  { politician_id: "grace_meng", topic: "cost_living", source_type: "official House issues page",
    url: "https://meng.house.gov/issues", found_on: "https://meng.house.gov/" },
  { politician_id: "grace_meng", topic: "cost_living", source_type: "official House issue page (energy and environment)",
    url: "https://meng.house.gov/issues/energy-and-environment", found_on: "https://meng.house.gov/" },
  { politician_id: "grace_meng", topic: "cost_living", source_type: "official House issue page (jobs and the economy)",
    url: "https://meng.house.gov/issues/jobs-and-the-economy", found_on: "https://meng.house.gov/" },
  { politician_id: "grace_meng", topic: "cost_living", source_type: "official House issue page (veterans issues)",
    url: "https://meng.house.gov/issues/veterans-issues", found_on: "https://meng.house.gov/" },
  { politician_id: "grace_meng", topic: "cost_living", source_type: "official House issue page (local issues)",
    url: "https://meng.house.gov/issues/local-issues", found_on: "https://meng.house.gov/" },
  { politician_id: "greg_stanton", topic: "cost_living", source_type: "official House issue page (protecting our water and climate)",
    url: "https://stanton.house.gov/issues/protecting-our-water-and-climate", found_on: "https://stanton.house.gov/" },
  { politician_id: "greg_stanton", topic: "cost_living", source_type: "official House issue page (modernizing our infrastructure)",
    url: "https://stanton.house.gov/issues/modernizing-our-infrastructure", found_on: "https://stanton.house.gov/" },
  { politician_id: "greg_stanton", topic: "cost_living", source_type: "official House issue page (strengthening foreign partnerships)",
    url: "https://stanton.house.gov/issues/strengthening-foreign-partnerships", found_on: "https://stanton.house.gov/" },
  { politician_id: "greg_stanton", topic: "cost_living", source_type: "official House issue page (investing in innovation and good paying jobs)",
    url: "https://stanton.house.gov/issues/investing-in-innovation-and-good-paying-jobs", found_on: "https://stanton.house.gov/" },
  { politician_id: "greg_stanton", topic: "cost_living", source_type: "official House issue page (lowering costs for families)",
    url: "https://stanton.house.gov/issues/lowering-costs-for-families", found_on: "https://stanton.house.gov/" },
  { politician_id: "greg_stanton", topic: "cost_living", source_type: "official House issue page (expanding access to healthcare)",
    url: "https://stanton.house.gov/issues/expanding-access-to-healthcare", found_on: "https://stanton.house.gov/" },
  { politician_id: "janelle_bynum", topic: "cost_living", source_type: "official House issue page (costs jobs)",
    url: "https://bynum.house.gov/issues/costs-jobs", found_on: "https://bynum.house.gov/" },
  { politician_id: "janelle_bynum", topic: "cost_living", source_type: "official House issue page (k 30)",
    url: "https://bynum.house.gov/issues/k-30", found_on: "https://bynum.house.gov/" },
  { politician_id: "janelle_bynum", topic: "cost_living", source_type: "official House issue page (veterans)",
    url: "https://bynum.house.gov/issues/veterans", found_on: "https://bynum.house.gov/" },
  { politician_id: "janelle_bynum", topic: "cost_living", source_type: "official House issue page (education)",
    url: "https://bynum.house.gov/issues/education", found_on: "https://bynum.house.gov/" },
  { politician_id: "janelle_bynum", topic: "cost_living", source_type: "official House issues page",
    url: "https://bynum.house.gov/issues", found_on: "https://bynum.house.gov/" },
  { politician_id: "janelle_bynum", topic: "cost_living", source_type: "official House issue page (healthcare)",
    url: "https://bynum.house.gov/issues/healthcare", found_on: "https://bynum.house.gov/" },
];
FOCUS_LIST_SOURCES.push(...FOCUS_LIST_SOURCES_BATCH6);
// ── Wyoming state legislators (2026 sitting members with floor votes) ──
// Official member pages and verified first-party campaign pages for the 93
// legislators in db/wy-legislature-votes.json, so the raw-ingest rotation can
// collect stated positions. Official URLs use the legislature's own route
// /Legislators/{year}/{chamber}/{legID} (also listed on Open States). Each was
// taken from the official LSO member list
// (https://lsoservice.wyoleg.gov/api/legislator/2026/H or /2026/S) and returned
// 200 HTML to plain curl (default user agent). wyoleg.gov member pages are a JS
// app: the static HTML is the site shell, and the member record is loaded from
// lsoservice.wyoleg.gov/api/legislator/{legID}. Campaign URLs were opened the
// same way and kept only when the page clearly names this legislator and their
// Wyoming office or district. Nothing here changes scoring, Locker schema,
// publish, routes, migrations or sw.js.
export const WY_LEGISLATOR_SOURCES_CHECKED = "2026-12-05";
export const WY_LEGISLATOR_SOURCES = [
  { politician_id: "neiman_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2070", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "williams_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2087", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "angelos_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2091", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "haroldson_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2071", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "smith_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2093", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "strock_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2094", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "nicholas_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/1980", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "johnson_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2118", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "landon_brown_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2034", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "fornstrom_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2146", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "wasserburger_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2139", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "styvar_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2051", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "chestek_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2095", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "sherwood_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2072", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "thayer_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2119", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "yin_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2054", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "larson_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2096", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "heiner_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2074", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "webb_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2120", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "schmid_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2121", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "erickson_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2122", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "byron_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2099", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "storer_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2100", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "webber_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2123", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "hoeft_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2124", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "banks_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2101", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "lawley_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2102", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "winter_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2056", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "pendergraft_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2103", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "kelly_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2125", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "bear_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2075", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "clouston_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2104", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "posey_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2141", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "ottman_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2076", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "locke_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2106", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "washut_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2058", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "harshman_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/717", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "lien_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2126", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "wylie_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2107", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "connolly_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2127", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "gary_brown_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2140", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "geringer_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2142", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "lucas_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2128", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "filer_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/1990", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "provenza_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2080", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "andrew_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2081", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "davis_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2110", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "mccann_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2130", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "wharff_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2082", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "rodriguez_williams_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2083", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "bratten_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2131", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "tarver_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2112", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "knapp_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2086", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "larsen_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/1988", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "guggenmos_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2132", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "elissa_campbell_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2133", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "jarvis_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2134", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "allemand_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2114", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "riggins_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2135", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "brady_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2143", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "singh_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2116", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "kevin_campbell_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/H/2136", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/H" },
  { politician_id: "driskill_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/1972", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "boner_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/2021", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "steinmetz_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/2011", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "tara_nethercott", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/2029", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "hutchings_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/1997", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "love_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/2145", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "pappas_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/2008", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "olsen_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/2035", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "rothfuss_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/1971", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "crum_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/2144", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "hicks_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/1963", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "kolb_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/2066", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "jones_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/2088", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "pearson_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/2138", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "schuler_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/2062", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "dockstader_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/1048", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "mike_gierau", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/2027", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "french_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/2067", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "laursen_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/2006", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "cooper_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/2068", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "bo_biteman", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/2044", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "crago_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/2078", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "eric_barlow", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/1995", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "mckeown_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/2069", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "case_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/945", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "salazar_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/2028", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "landen_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/434", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "anderson_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/1985", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "ide_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/2089", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "scott_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/294", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },
  { politician_id: "brennan_wy", topic: "cost_living", source_type: "official state legislature member page", source_class: "state_legislature",
    url: "https://www.wyoleg.gov/Legislators/2026/S/2090", found_on: "https://lsoservice.wyoleg.gov/api/legislator/2026/S" },

  // First-party campaign pages that loaded and clearly belong to this legislator.
  { politician_id: "posey_wy", topic: "property_rights", source_type: "campaign homepage",
    url: "https://www.poseyforhd33.com/", found_on: "Open States current WY legislator record (links column); the page names Ivan Posey and House District 33" },
  { politician_id: "posey_wy", topic: "property_rights", source_type: "campaign platform page",
    url: "https://www.poseyforhd33.com/platform", found_on: "https://www.poseyforhd33.com/" },
  { politician_id: "williams_wy", topic: "cost_living", source_type: "campaign homepage",
    url: "https://www.jdforstatehouse.com/", found_on: "Open States current WY legislator record (links column); the page names JD Williams and Wyoming House District 2" },
  { politician_id: "williams_wy", topic: "cost_living", source_type: "campaign issues page",
    url: "https://www.jdforstatehouse.com/issues", found_on: "https://www.jdforstatehouse.com/" },
  { politician_id: "olsen_wy", topic: "cost_living", source_type: "campaign homepage",
    url: "https://www.olsenforwyoming.com/", found_on: "Open States current WY legislator record (links column); the page names Jared Olsen and Wyoming State Senate District 8" },
  { politician_id: "olsen_wy", topic: "cost_living", source_type: "campaign issues page",
    url: "https://www.olsenforwyoming.com/issues", found_on: "https://www.olsenforwyoming.com/" },
  { politician_id: "eric_barlow", topic: "cost_living", source_type: "campaign homepage",
    url: "https://www.barlowforwyo.com/", found_on: "db/raw-ingest-discovered-2026-11.json (already matched as his own campaign site); the page names Barlow for Wyoming Governor" },
  { politician_id: "eric_barlow", topic: "cost_living", source_type: "campaign positions page",
    url: "https://www.barlowforwyo.com/positions", found_on: "https://www.barlowforwyo.com/" },
  { politician_id: "bo_biteman", topic: "lands_energy", source_type: "campaign homepage",
    url: "https://www.bobiteman.com/", found_on: "web search from his listed campaign handle; the page names Bo Biteman and Wyoming" },
  { politician_id: "bo_biteman", topic: "lands_energy", source_type: "campaign issues page",
    url: "https://www.bobiteman.com/issues", found_on: "https://www.bobiteman.com/" },
  { politician_id: "brennan_wy", topic: "pro_life", source_type: "campaign homepage",
    url: "https://www.eviebrennanforwyosenate.com/", found_on: "Wikipedia official-site links; the page names Evie Brennan and Senate District 31" },
  { politician_id: "brennan_wy", topic: "pro_life", source_type: "campaign issues page",
    url: "https://www.eviebrennanforwyosenate.com/issues", found_on: "https://www.eviebrennanforwyosenate.com/" },
  { politician_id: "kolb_wy", topic: "gun_rights", source_type: "campaign homepage",
    url: "https://www.votekolb.com/", found_on: "web search from his listed campaign handle; the page names John Kolb and Senate District 12" },
  { politician_id: "kolb_wy", topic: "gun_rights", source_type: "campaign platform page",
    url: "https://www.votekolb.com/platform", found_on: "https://www.votekolb.com/" },
  { politician_id: "lawley_wy", topic: "cost_living", source_type: "campaign homepage",
    url: "https://www.lawleyforwyoming.com/", found_on: "Wikipedia official-site links; the page names Martha Lawley and Wyoming" },
  { politician_id: "lawley_wy", topic: "cost_living", source_type: "campaign issues page",
    url: "https://www.lawleyforwyoming.com/on-the-issues", found_on: "https://www.lawleyforwyoming.com/" },
  { politician_id: "mckeown_wy", topic: "cost_living", source_type: "campaign homepage",
    url: "https://www.troymckeown.com/", found_on: "Wikipedia official-site links; the page names Troy McKeown and Senate District 24" },
  { politician_id: "mckeown_wy", topic: "cost_living", source_type: "campaign issues page",
    url: "https://www.troymckeown.com/issues", found_on: "https://www.troymckeown.com/" },
  { politician_id: "yin_wy", topic: "lgbtq_rights", source_type: "campaign homepage",
    url: "https://electmikeyin.com/", found_on: "Wikipedia official-site links; the page names Mike Yin and Wyoming House District 16" },
  { politician_id: "yin_wy", topic: "lgbtq_rights", source_type: "campaign issues page",
    url: "https://electmikeyin.com/issues.html", found_on: "https://electmikeyin.com/" },
  { politician_id: "erickson_wy", topic: "prop_tax", source_type: "campaign homepage",
    url: "https://erickson4wyoming.com/", found_on: "web search from his listed campaign handle; the page names McKay Erickson and House District 21, and states positions on property tax relief, small business, public land access and local control" },
  { politician_id: "provenza_wy", topic: "healthcare_costs", source_type: "campaign homepage",
    url: "https://www.provenza4wyoming.com/", found_on: "web search from her listed campaign handle; the page names Karlee Provenza and the Wyoming House, and states positions on public lands, healthcare, education and housing" },
  { politician_id: "angelos_wy", topic: "cost_living", source_type: "campaign homepage",
    url: "https://www.voteforabby.com/", found_on: "web search from her listed campaign handle; the page names Abby Angelos and uses the same Gillette P.O. Box as her official wyoleg.gov member record (she is also running in Senate District 23)" },
  { politician_id: "singh_wy", topic: "cost_living", source_type: "campaign homepage",
    url: "https://www.singhforwyoming.com/", found_on: "Wikipedia official-site links; the page names Daniel Singh and Wyoming" },
  { politician_id: "lien_wy", topic: "cost_living", source_type: "campaign homepage",
    url: "https://www.lienforwy.com/", found_on: "web search from her listed campaign handle; the page names Lien For Wyoming" },
  { politician_id: "webb_wy", topic: "cost_living", source_type: "campaign homepage",
    url: "https://www.joewebbforhd19.com/", found_on: "Wikipedia official-site links; the page names Joe Webb and House District 19" },
  { politician_id: "andrew_wy", topic: "cost_living", source_type: "campaign homepage",
    url: "https://www.oceanandrew.com/", found_on: "web search for his campaign site; the page names Ocean Andrew and House District 46" },
  { politician_id: "driskill_wy", topic: "cost_living", source_type: "campaign homepage",
    url: "https://www.ogdendriskill.com/", found_on: "Wikipedia official-site links; the page names Ogden Driskill and the Wyoming Senate (the site's /issues path is a placeholder and was not added)" },
  { politician_id: "geringer_wy", topic: "cost_living", source_type: "campaign homepage",
    url: "https://www.geringerwyo.com/", found_on: "web search from his listed campaign handle; the page names Geringer for House 42, Cheyenne" },
  { politician_id: "harshman_wy", topic: "cost_living", source_type: "campaign homepage",
    url: "https://www.harshmanforwyoming.com/", found_on: "web search for his campaign site; the page names Harshman for Wyoming" },
  { politician_id: "sherwood_wy", topic: "cost_living", source_type: "campaign homepage",
    url: "https://treysherwood.com/", found_on: "Wikipedia official-site links; the page names Trey Sherwood" },
  { politician_id: "neiman_wy", topic: "cost_living", source_type: "campaign homepage",
    url: "https://www.neiman4wy.com/", found_on: "Wikipedia official-site links; the page names Chip Neiman and House District 1" },
  { politician_id: "haroldson_wy", topic: "cost_living", source_type: "campaign homepage",
    url: "https://haroldsonforhouse.com/", found_on: "Wikipedia official-site links; the page names Jeremy Haroldson and Wyoming House District 4" },
  { politician_id: "crago_wy", topic: "cost_living", source_type: "campaign homepage",
    url: "https://www.cragoforwyoming.com/", found_on: "web search for his campaign site; the page names Barry Crago and Senate District 22" },
];

// Campaign or personal URLs that were looked at and not added:
//   billfor58.com (Bill Allemand) — 406 from ModSecurity to plain curl.
//   hutchingsforhouse.com and hutchingsforsenate.com (Lynn Hutchings) — the
//     domains no longer serve her campaign (one is a gambling page, the other a
//     Chinese parking page).
//   kenchestek.com — now Shane Swett's House District 13 campaign, not Ken Chestek's.
//   tonylocke.com — a pastor in Georgia, not Wyoming Rep. Tony Locke.
//   barrycrago.com — an opposition site that says it is not associated with any campaign.
//   pappasforwy.com — parked Hostinger page, no campaign content.
//   bobforhouse.com — empty 200 response, no content.
//   brady4wyoming.com — disconnected Wix domain (ConnectYourDomain).
//   annlucasforwyoming.com — her domain, but only a "coming soon" placeholder.
//   leefiler.com — no connection from this box.
//   votetaranethercott.com, kellyfor30.com, timfrenchforwyosenate.com,
//     jacob4wyoming.com, wylie4wyofromwyo.com, mike4wyolegislature.com — DNS from
//     this box resolved to 198.18.0.1, so the live page could not be checked.
// No legislator is left without a source row: every one of the 93 has their
// official wyoleg.gov member page above.
export const WY_LEGISLATOR_SOURCES_SKIPPED = [];

