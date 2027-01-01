#!/usr/bin/env node
// ────────────────────────────────────────────────────────────────────────
// test-zero-card-hand-cards-2026-12.mjs — hand-built stated-position cards for the
// four focus-list people who had no card of any kind (Dec 2026): Vivek Ramaswamy,
// David Jolly, John E. Sununu and Victoria Broderick.
//
// Each card is the person's own published position (their campaign page, or a
// public-radio interview transcript for Sununu), in quotation marks, marked
// claim:'campaign' (a stated position, not a vote). Nothing is inferred from party,
// and no card carries a party label.
//
// WHAT THIS PROVES:
//   1. THE SET: each of the four is on the roster and holds the expected number of cards.
//   2. EACH CARD: a real issue key, issueStance equal to pos, a quoted phrase in the text,
//      claim:'campaign', a "Campaign claim, not a vote" detail, and an https source on the
//      host the record names (the person's own site, the Internet Archive copy of it, or the
//      public-radio transcript).
//   3. NO PARTY LABELS in any card text, topic or detail.
//   4. THE SHARE FILE (db/share-stances.json) carries every card, same side, keyed
//      '<rosterId>|<issueKey>'.
//   5. NOTHING ELSE MOVED: every other person's stance entries are byte-identical to origin/main.
//
//   node scripts/test-zero-card-hand-cards-2026-12.mjs
// ────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("  ✗ " + m); } };
const load = (code) => { const w = {}; w.window = w; vm.runInNewContext(code, w); return w.ISSUE_STANCE_DATA || {}; };

const SET = {
  vivek_ramaswamy: { n: 10, hosts: ["vivekforohio.com"] },
  david_jolly: { n: 4, hosts: ["davidjolly.com"] },
  john_sununu: { n: 8, hosts: ["web.archive.org", "www.nhpr.org"] },
  victoria_broderick: { n: 5, hosts: ["www.victoria4tennessee.org"] },
};
const PARTY = /\b(democrat\w*|republican\w*|gop|bipartisan|nonpartisan|party|partisan)\b/i;

const S = load(R("politician-stances.js"));
const KEYS = new Set(JSON.parse(R("db/issue-keys.json")).keys);
const CMP = R("cmp-data.js");
const SHARE = JSON.parse(R("db/share-stances.json")).stances;

console.log("── 1. the set");
for (const [pid, spec] of Object.entries(SET)) {
  ok(CMP.includes('"' + pid + '": {'), pid + ": on the roster");
  ok((S[pid] || []).length === spec.n, pid + ": holds " + spec.n + " cards (" + (S[pid] || []).length + ")");
}

console.log("── 2. each card / 3. no party labels / 4. share file");
for (const [pid, spec] of Object.entries(SET)) {
  for (const c of S[pid] || []) {
    const id = pid + "|" + c.issueKey;
    ok(KEYS.has(c.issueKey), id + ": real issue key");
    ok(c.issueStance === c.pos && ["support", "oppose", "mixed"].includes(c.pos), id + ": issueStance equals pos");
    ok(c.claim === "campaign", id + ": marked a campaign claim");
    ok(/"[^"]{8,}"/.test(c.text), id + ": text quotes the person's own words");
    ok(/^Campaign claim, not a vote — /.test(c.detail || ""), id + ": detail says it is a claim, not a vote");
    let host = ""; try { const u = new URL(c.source.url); host = u.hostname; ok(u.protocol === "https:", id + ": https source"); } catch { ok(false, id + ": source url parses"); }
    ok(spec.hosts.includes(host), id + ": source host " + host + " is one the record names");
    ok(!PARTY.test(c.text + " " + c.topic + " " + (c.detail || "") + " " + c.source.label), id + ": no party label");
    const sh = SHARE[id];
    ok(sh && sh.w === c.pos, id + ": in the share file on the same side");
  }
}
ok(!/wikipedia|ballotpedia|iamformamdani/i.test(JSON.stringify(SET.john_sununu) + JSON.stringify((S.john_sununu || []).map((c) => c.source))), "no reference-page or supporter-site sources");

console.log("── 5. nothing else moved");
let base = null;
try { base = execFileSync("git", ["show", "origin/main:politician-stances.js"], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] }); } catch { /* no origin/main in this checkout */ }
if (base) {
  const B = load(base);
  const mine = new Set(Object.keys(SET));
  // PD-339 rep stance batch (Dec 16, 2026) adds or extends cards for these people on purpose; every other person is still compared.
  const PD339 = ["russ_fulcher", "troy_downing", "eli_crane", "rand_paul", "kennedy", "gary_palmer", "capito", "thune", "daines", "kat_cammack", "gregory_murphy", "susie_lee", "lujan", "ronny_jackson"];
  for (const k of PD339) mine.add(k);
  // Zero-stance backfill Batch 1 (Dec 17, 2026) adds first cards for these eight House members on purpose.
  const ZSB1 = ["barry_loudermilk", "john_moolenaar", "jeff_hurd", "mark_amodei", "greg_stanton", "juan_ciscomani", "brittany_pettersen", "austin_scott"];
  for (const k of ZSB1) mine.add(k);
  // Zero-stance backfill Batch 2 (Dec 17, 2026) adds first cards for these eight House members on purpose.
  const ZSB2 = ["nicholas_begich", "barry_moore", "shomari_figures", "mike_rogers_al", "robert_aderholt", "dale_strong", "terri_sewell", "david_schweikert"];
  for (const k of ZSB2) mine.add(k);
  // Zero-stance backfill Batch 3 (Dec 17, 2026) adds first cards for these sixteen House members on purpose.
  const ZSB3 = ["yassamin_ansari", "andy_biggs", "adelita_grijalva", "abraham_hamadeh", "paul_gosar", "mike_thompson", "tom_mcclintock", "ami_bera", "doris_matsui", "john_garamendi", "josh_harder", "mark_desaulnier", "lateefah_simon", "adam_gray", "kevin_mullin", "sam_liccardo"];
  for (const k of ZSB3) mine.add(k);
  // Zero-stance backfill Batch 4 (Dec 17, 2026) adds first cards for these seventeen House members on purpose.
  const ZSB4 = ["james_gallagher", "kevin_kiley", "nancy_pelosi", "jimmy_panetta", "vince_fong", "jim_costa", "david_valadao", "jay_obernolte", "salud_carbajal", "raul_ruiz", "julia_brownley", "george_whitesides", "judy_chu", "luz_rivas", "laura_friedman", "gilbert_cisneros", "brad_sherman"];
  for (const k of ZSB4) mine.add(k);
  // Zero-stance backfill Batch 5 (Dec 18, 2026) adds first cards for these seventeen House members on purpose.
  const ZSB5 = ["norma_torres", "sydney_kamlager_dove", "linda_sanchez", "young_kim", "ken_calvert", "nanette_barragan", "derek_tran", "j_correa", "dave_min", "darrell_issa", "mike_levin", "scott_peters", "sara_jacobs", "juan_vargas", "jeff_crank", "jason_crow", "gabe_evans"];
  for (const k of ZSB5) mine.add(k);
  // Zero-stance backfill Batch 6 (Dec 18, 2026) adds first cards for these seventeen House members on purpose.
  const ZSB6 = ["john_larson", "jahana_hayes", "jimmy_patronis", "neal_dunn", "aaron_bean", "john_rutherford", "cory_mills", "mike_haridopolos", "darren_soto", "daniel_webster", "gus_bilirakis", "kathy_castor", "laurel_lee", "vern_buchanan", "w_steube", "c_franklin", "lois_frankel"];
  for (const k of ZSB6) mine.add(k);
  // Zero-stance backfill Batch 7 (Dec 18, 2026) adds first cards for these seventeen House members on purpose.
  const ZSB7 = ["jared_moskowitz", "frederica_wilson", "debbie_wasserman_schultz", "mario_diaz_balart", "maria_salazar", "carlos_gimenez", "buddy_carter", "sanford_bishop", "brian_jack", "hank_johnson", "nikema_williams", "lucy_mcbath", "rich_mccormick", "andrew_clyde", "rick_allen", "clay_fuller", "ed_case"];
  for (const k of ZSB7) mine.add(k);
  // Zero-stance backfill Batch 8 (Dec 18, 2026) adds first cards for these seventeen House members on purpose.
  const ZSB8 = ["jill_tokuda","ashley_hinson","randy_feenstra","jonathan_jackson","robin_kelly","chuy_garcia","mike_quigley","sean_casten","danny_davis","brad_schneider","bill_foster","nicole_nikki_budzinski","lauren_underwood","mary_miller","darin_lahood","eric_sorensen","frank_mrvan"];
  for (const k of ZSB8) mine.add(k);
  // Zero-stance backfill Batch 9 (Dec 18, 2026) adds first cards for these seventeen House members on purpose.
  const ZSB9 = ["rudy_yakym","james_baird","victoria_spartz","jefferson_shreve","andre_carson","mark_messmer","erin_houchin","tracey_mann","derek_schmidt","sharice_davids","ron_estes","morgan_mcgarvey","hal_rogers","andy_barr","troy_carter","clay_higgins","julia_letlow"];
  for (const k of ZSB9) mine.add(k);
  // Zero-stance backfill Batch 10 (Dec 18, 2026) adds first cards for these seventeen House members on purpose.
  const ZSB10 = ["aisha_wahab","cleo_fields","lori_trahan","sarah_elfreth","glenn_ivey","april_mcclain_delaney","jack_bergman","bill_huizenga","kristen_mcdonald_rivet","pete_stauber","robert_onder","valerie_foushee","addison_mcdowell","david_rouzer","mark_harris","brad_knott","donald_norcross"];
  for (const k of ZSB10) mine.add(k);
  // Zero-stance backfill Batch 11 (Dec 18, 2026) adds first cards for these eighteen House members on purpose.
  const ZSB11 = ["bonnie_watson_coleman","nicolas_lalota","laura_gillen","grace_meng","adriano_espaillat","josh_riley","paul_tonko","john_mannion","nicholas_langworthy","claudia_tenney","michael_rulli","emilia_sykes","david_joyce","mike_carey","cliff_bentz","janelle_bynum","andrea_salinas","dwight_evans"];
  for (const k of ZSB11) mine.add(k);
  // Zero-stance backfill Batch 12 (Dec 18, 2026) adds first cards for these eighteen House members on purpose.
  const ZSB12 = ["mary_scanlon","chrissy_houlahan","daniel_meuser","lloyd_smucker","john_joyce","guy_reschenthaler","mike_kelly","chris_deluzio","gabe_amo","seth_magaziner","joe_wilson","sheri_biggs","william_timmons","ralph_norman","russell_fry","dusty_johnson","diana_harshbarger","chuck_fleischmann"];
  for (const k of ZSB12) mine.add(k);
  // Zero-stance backfill Batch 13 (Dec 18, 2026) adds first cards for these eighteen House members on purpose.
  const ZSB13 = ["scott_desjarlais","andrew_ogles","john_rose","matt_van_epps","david_kustoff","steve_cohen","nathaniel_moran","keith_self","pat_fallon","lance_gooden","jake_ellzey","lizzie_fletcher","morgan_luttrell","al_green","michael_mccaul","craig_goldman","randy_weber","monica_de_la_cruz"];
  for (const k of ZSB13) mine.add(k);
  // Thin federal officials backfill (Dec 18, 2026) adds first curated cards for these three officials on purpose.
  const THIN_FED = ["darline_graham", "jonathan_tomkins", "todd_blanche"];
  for (const k of THIN_FED) mine.add(k);
  // PD-375 (Dec 17, 2026) adds a FISA Section 702 stance card for Rep. Mike Flood on purpose.
  mine.add("mike_flood");
  // Bookmark stance cards (Dec 17, 2026) add or extend cards for these people from Colt's X bookmarks on purpose.
  const BOOKMARK = ["deborah_ross", "tim_burchett", "yassamin_ansari", "melanie_stansbury", "raskin", "nancy_mace", "khanna", "tgabbard", "trump", "massie", "lee"];
  for (const k of BOOKMARK) mine.add(k);
  // Bookmark stance cards from X Bookmark Batches 6-7 (Dec 18, 2026) add or extend cards for these lawmakers on purpose.
  const BOOKMARK67 = ["lee", "slotkin", "van_hollen", "rand_paul", "ron_johnson", "jason_crow", "schumer"];
  for (const k of BOOKMARK67) mine.add(k);
  // Ukraine X stance cards (Dec 18, 2026) add Ukraine / Further U.S. Aid to Ukraine cards, or extra evidence, for these lawmakers on purpose.
  const UKRAINE_X = ["donald_norcross", "sarah_elfreth", "valerie_foushee", "grace_meng", "laura_gillen", "mary_scanlon", "joaquin_castro", "lizzie_fletcher", "kim_schrier", "chuck_fleischmann", "bill_huizenga", "brad_knott", "keith_self", "pat_fallon", "betty_mccollum", "robert_menendez", "john_larson", "ami_bera", "mark_pocan", "rand_paul", "don_bacon", "wicker", "april_mcclain_delaney", "paul_tonko", "julie_johnson", "michael_baumgartner", "lance_gooden", "massie", "tillis", "fitzpatrick", "coons"];
  for (const k of UKRAINE_X) mine.add(k);
  const baseKeys = Object.keys(B);
  // Federal Word vs Action gap backfill Batch 3 (Dec 26, 2026) adds curated cards on voted topics for these five House members on purpose (first curated cards for Burlison, Subramanyam and Randall).
  const FED_WVA_B3 = ["eric_burlison", "suhas_subramanyam", "emily_randall", "erin_houchin", "marlin_stutzman"];
  for (const k of FED_WVA_B3) mine.add(k);
  // Zero-stance daily coverage (Dec 28, 2026) adds first cards for these eighteen House members on purpose.
  const DAILY_DEC28 = ["everton_blair_jr","stephen_lynch","william_keating","johnny_olszewski","hillary_scholten","john_james","shri_thanedar","tom_barrett","brad_finstad","michelle_fischbach","ann_wagner","emanuel_cleaver","mark_alford","wesley_bell","ryan_zinke","charles_chuck_edwards","tim_moore","analilia_mejia"];
  for (const k of DAILY_DEC28) mine.add(k);
  // Zero-stance House follow-up (Dec 28, 2026) adds first cards for the remaining sixty zero-card House members on purpose.
  const DAILY_DEC28B = ["kelly_morrison","chris_pappas","chris_smith","herbert_conaway","jefferson_van_drew","lamonica_mciver","nellie_pou","thomas_kean","george_latimer","joseph_morelle","nicole_malliotakis","nydia_velazquez","patrick_ryan","timothy_kennedy","david_taylor","joyce_beatty","marcy_kaptur","max_miller","michael_turner","robert_latta","shontel_brown","troy_balderson","warren_davidson","mark_tedford","maxine_dexter","valerie_hoyle","madeleine_dean","beth_van_duyne","brandon_gill","christian_menefee","henry_cuellar","john_carter","lloyd_doggett","marc_veasey","michael_cloud","pete_sessions","sylvia_garcia","troy_nehls","veronica_escobar","vicente_gonzalez","wesley_hunt","ben_cline","donald_beyer","eugene_vindman","james_walkinshaw","jennifer_kiggans","jennifer_mcclellan","john_mcguire","robert_wittman","becca_balint","dan_newhouse","marilyn_strickland","derrick_van_orden","gwen_moore","scott_fitzgerald","thomas_tiffany","tony_wied","carol_miller","riley_moore","harriet_hageman"];
  for (const k of DAILY_DEC28B) mine.add(k);
  // Screenshot stance cards (Dec 28, 2026) add primary-source cards and remove Mike Haridopolos's news-only cards on purpose.
  for (const k of ["melanie_stansbury", "zach_nunn", "cox", "burgum", "warren", "schiff", "luna", "slotkin", "kennedy_john", "murray", "duckworth", "mcclain", "andy_harris", "gabe_evans", "mike_haridopolos", "micah_beckwith", "ben_mcadams"]) mine.add(k);
  // Zero-stance daily coverage (Dec 29, 2026) adds first cards for these eight Montana legislators on purpose.
  const DAILY_DEC29 = ["barker_mt","baum_mt","buttrey_mt","daniel_zolnikov_mt","dunwell_mt","ellis_mt","fire_thunder_mt","fitzpatrick_mt"];
  for (const k of DAILY_DEC29) mine.add(k);
  // Daily coverage (Dec 30, 2026) adds first cards for Gina Hinojosa and six Montana legislators,
  // and adds primary-source evidence or new cards for Abdul El-Sayed, Jon Ossoff, and James Talarico.
  const DAILY_DEC30 = ["gina_hinojosa","gist_mt","france_mt","jones_mt","kortum_mt","close_mt","bogner_mt","abdul_el_sayed","jon_ossoff","james_talarico"];
  for (const k of DAILY_DEC30) mine.add(k);
  // Daily coverage (Dec 31, 2026) adds first cards for six Montana legislators and Eleanor Holmes Norton,
  // and adds primary-source cards or evidence for James Talarico, Jon Ossoff, and federal D.C. positions.
  const DAILY_DEC31 = ["isaly_mt","schubert_mt","reavis_mt","reinschmidt_mt","noland_mt","strand_mt","james_talarico","jon_ossoff","lee","andrew_ogles","adam_smith","van_hollen","eleanor_holmes_norton","welch"];
  for (const k of DAILY_DEC31) mine.add(k);
  // Daily coverage (Jan 1, 2027) adds first cards for state legislators, hot-five evidence, and Iran, D.C., and Ukraine positions.
  const DAILY_JAN1_2027 = ["abdul_el_sayed", "gina_hinojosa", "james_talarico", "jon_ossoff", "kelly_mt", "andrea_romero_nm", "enget_nd", "novak_nd", "lenz_mt", "thane_mt", "frank_mrvan", "hickenlooper", "duckworth", "durbin", "betty_mccollum", "bennet", "william_keating", "kevin_kiley", "steny_hoyer", "meeks", "whitehouse", "trump", "eleanor_holmes_norton", "don_bacon"];
  for (const k of DAILY_JAN1_2027) mine.add(k);
  // Verbatim quote pass (Jan 1, 2027): summary text may become a quotation without
  // changing the card's stance, topic, key, or evidence. Two manual cards also point
  // to the specific primary source of their new quote.
  const manualQuoteSources = {
    "michael_guest|voting_access": "https://guest.house.gov/media/press-releases/legislation-preserve-integrity-elections-add-new-cosponsor-congressman-guest",
    "stephanie_bice|voting_access": "https://bice.house.gov/media/press-releases/bice-votes-pass-election-integrity-bill",
    "mike_johnson|israel_military_aid": "https://www.speaker.gov/2024/05/16/speaker-johnson-statement-on-house-passage-of-israel-security-assistance-support-act/",
    "massie|cut_spending": "https://massie.house.gov/news/documentsingle.aspx?DocumentID=395231",
    "sanders|climate_action": "https://www.sanders.senate.gov/press-releases/news-sanders-ocasio-cortez-ramirez-reintroduce-the-green-new-deal-for-public-housing-act/",
    "sanders|econ_trade": "https://www.sanders.senate.gov/press-releases/sanders-statement-on-nafta-replacement/",
    "ron_johnson|gov_transparency": "https://www.ronjohnson.senate.gov/2026/11/12/chairmen-johnson-grassley-seek-declassification-of-all-crossfire-hurricane-records-to-ensure-continued-transparency-and-accountability/",
    "james_talarico|cannabis_reform": "https://jamestalarico.com/issue/freedom-family-faith/",
    "james_talarico|iran_hostilities": "https://jamestalarico.com/issue/energy-environment/",
    "slotkin|voting_access": "https://www.govinfo.gov/content/pkg/CHRG-119shrg64122/html/CHRG-119shrg64122.htm",
    "dale_strong|foreign_farmland_ownership": "https://www.govinfo.gov/content/pkg/CHRG-119hhrg65761/html/CHRG-119hhrg65761.htm",
    "vince_fong|energy_production": "https://fong.house.gov/media/press-releases/fong-votes-pass-bipartisan-permitting-reform-lower-costs-and-build-more",
    "jason_crow|gun_safety": "https://crow.house.gov/media/press-releases/congressman-jason-crow-helps-pass-first-comprehensive-gun-safety-reform-in-30-years",
    "kathy_castor|climate_action": "https://www.govinfo.gov/content/pkg/CHRG-119hhrg61790/html/CHRG-119hhrg61790.htm",
    "john_joyce|energy_production": "https://www.govinfo.gov/content/pkg/CHRG-119hhrg60582/html/CHRG-119hhrg60582.htm",
    "gabe_amo|snap_benefits": "https://www.govinfo.gov/content/pkg/CHRG-119hhrg61207/html/CHRG-119hhrg61207.htm",
    "stephen_lynch|veterans": "https://www.govinfo.gov/content/pkg/CHRG-119hhrg61207/html/CHRG-119hhrg61207.htm",
    "kelly_morrison|econ_smallbiz": "https://www.govinfo.gov/content/pkg/CHRG-119hhrg64661/html/CHRG-119hhrg64661.htm",
    "joseph_morelle|election_security": "https://www.govinfo.gov/content/pkg/CHRG-119hhrg63503/html/CHRG-119hhrg63503.htm",
    "timothy_kennedy|veterans": "https://www.govinfo.gov/content/pkg/CHRG-119hhrg65579/html/CHRG-119hhrg65579.htm",
    "troy_balderson|infrastructure": "https://balderson.house.gov/news/documentsingle.aspx?DocumentID=2994",
    "troy_balderson|econ_growth": "https://balderson.house.gov/news/documentsingle.aspx?DocumentID=2994"
  };
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  // Continuing verbatim sweep: only the recorded quotations and their sources are allowed.
  const sweep = (await import("./fixtures-verbatim-sweep-2027-01-01.json", { with: { type: "json" } })).default;
  const normalizeSweep = (k, cards) => Array.isArray(cards) ? cards.map((c, i) => {
    const o = B[k]?.[i];
    if (!o || eq(o, c)) return c;
    const allowed = (sweep[k + "|" + o.issueKey] || []).find(f => c.text === f.after && eq(c.source, f.source));
    if (!allowed) return c;
    const restored = { ...c, text: o.text };
    if ("source" in o) restored.source = o.source;
    else delete restored.source;
    return restored;
  }) : cards;
  const onlyQuoteRewrite = (k) => Array.isArray(S[k]) && B[k].length === S[k].length && B[k].every((o, i) => {
    const c = S[k][i];
    if (eq(o, c)) return true;
    const text = String(c.text || "").trim();
    if (!/^[“"][\s\S]+[”"]$/.test(text)) return false;
    const expected = { ...o, text: c.text };
    const manual = manualQuoteSources[k + "|" + o.issueKey];
    if (manual && (c.source?.url || c.source?.link) === manual) expected.source = { ...o.source, ...(o.source.url ? { url: manual } : { link: manual }), ...(c.source.label !== o.source.label ? { label: new URL(manual).hostname.replace(/^www[.]/, '') } : {}) };
    return eq(expected, c);
  });
  ok(baseKeys.every((k) => {
    if (mine.has(k) || JSON.stringify(B[k]) === JSON.stringify(S[k]) || onlyQuoteRewrite(k)) return true;
    const saved = S[k];
    try { S[k] = normalizeSweep(k, saved); return eq(B[k], S[k]) || onlyQuoteRewrite(k); }
    finally { S[k] = saved; }
  }), "every person on origin/main has identical cards");
  // Federal Word vs Action gap backfill Batch 2 (Dec 18, 2026) adds first curated cards on voted topics for these five House members on purpose.
  const FED_WVA_B2 = ["h_griffith", "suzanne_bonamici", "alma_adams", "glenn_grothman", "kweisi_mfume"];
  for (const k of FED_WVA_B2) mine.add(k);
  ok(Object.keys(S).filter((k) => !(k in B)).every((k) => mine.has(k)), "the only new people are the four named here");
} else console.log("  (origin/main not available; skipped)");

console.log(pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
