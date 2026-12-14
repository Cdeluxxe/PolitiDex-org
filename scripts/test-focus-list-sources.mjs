#!/usr/bin/env node
// test-focus-list-sources.mjs — official pages for focus-list members who had none
// (FOCUS_LIST_SOURCES in netlify/lib/raw-ingest-source-types.mjs, merged by raw-ingest-core.mjs).
//   1. Every row is https, listed once, for a focus-list member, with a `found_on`, and counts
//      as a campaign or official page for the Evidence Locker. No news or social hosts.
//   2. Skipped members are not in the rows; every focus-list member is either plannable or skipped.
//   3. Each page sits once in its member's row, tier 1, focus-list source_id; the off switch works.
//   node scripts/test-focus-list-sources.mjs
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("  ✗ " + m); } };
const _log = console.log; console.log = () => {};
const types = await import("../netlify/lib/raw-ingest-source-types.mjs");
const core = await import("../netlify/lib/raw-ingest-core.mjs");
const score = await import("../netlify/lib/stance-score-core.mjs");
const locker = await import("../netlify/lib/evidence-locker-core.mjs");
console.log = _log;
const FS = types.FOCUS_LIST_SOURCES, SKIP = new Set(types.FOCUS_LIST_SOURCES_SKIPPED);
const focus = new Set(core.FOCUS_LIST);
const SCORED = new Set(score.SCORED_TOPICS);
const BAD_HOST = /(^|\.)(facebook|x|twitter|instagram|tiktok|wikipedia|ballotpedia|nytimes|cnn|foxnews|politico|apnews|reuters)\.(com|org)$/;

console.log("── 1. rows");
ok(FS.length >= 40, `at least 40 rows (${FS.length})`);
for (const pid of ["abdul_el_sayed", "pia_dandiya", "david_jolly", "bruce_blakeman", "hegseth", "rfkjr", "gretchen_whitmer", "kelly_ayotte", "phil_scott", "jared_polis"]) ok(FS.some((s) => s.politician_id === pid), `${pid}: now has a source`);
ok(new Set(FS.map((s) => s.url)).size === FS.length, "no URL listed twice");
ok(FS.filter((s) => s.source_class === "youtube").every((s) => /^UC[\w-]{22}$/.test(s.channel_id) && s.url.endsWith(s.channel_id)), "every channel row has a channel id and its feed url");
ok(/^\d{4}-\d{2}-\d{2}$/.test(types.FOCUS_LIST_SOURCES_CHECKED), "check date recorded");
for (const s of FS) {
  const h = new URL(s.url).hostname;
  ok(/^https:\/\//.test(s.url), `${s.url}: https`);
  ok(focus.has(s.politician_id) || Array.isArray(types.FOCUS_LIST_SOURCES_BATCH5) && types.FOCUS_LIST_SOURCES_BATCH5.includes(s) || Array.isArray(types.FOCUS_LIST_SOURCES_BATCH6) && types.FOCUS_LIST_SOURCES_BATCH6.includes(s) || Array.isArray(types.FOCUS_LIST_SOURCES_BATCH7) && types.FOCUS_LIST_SOURCES_BATCH7.includes(s) || Array.isArray(types.FOCUS_LIST_SOURCES_BATCH8) && types.FOCUS_LIST_SOURCES_BATCH8.includes(s) || Array.isArray(types.FOCUS_LIST_SOURCES_BATCH9) && types.FOCUS_LIST_SOURCES_BATCH9.includes(s) || Array.isArray(types.FOCUS_LIST_SOURCES_BATCH10) && types.FOCUS_LIST_SOURCES_BATCH10.includes(s) || Array.isArray(types.FOCUS_LIST_SOURCES_SKIPLIST1) && types.FOCUS_LIST_SOURCES_SKIPLIST1.includes(s) || Array.isArray(types.FOCUS_LIST_SOURCES_SKIPLIST2) && types.FOCUS_LIST_SOURCES_SKIPLIST2.includes(s), `${s.politician_id}: on the focus list (batch 5 to 10 rows are roster-only, see sections 1h, 1i, 1j, 1m, 1n and 1o)`);
  ok(typeof s.found_on === "string" && s.found_on.length > 0, `${s.url}: found_on recorded`);
  ok(!BAD_HOST.test(h), `${s.url}: not a news or social host`);
  if (s.source_class !== "youtube") ok(locker.isCampaignOrOfficial(s.source_type, s.url), `${s.url}: counts as a campaign or official page`);
  if (s.box_blocked) ok(s.source_class !== "youtube", `${s.url}: box_blocked marks a page`);
  ok(SCORED.has(s.topic), `${s.url}: ${s.topic} is a scored key`);
  if (/(^|\.)house\.gov$/.test(h)) ok(s.found_on === "https://www.house.gov/representatives" || s.found_on === `https://${h}/`, `${s.url}: copied from the House directory, or linked from the member's own home page`);
}

console.log("── 1b. House members whose only page was a Congress.gov bio (second pass)");
const HOUSE_GAP = ["brandon_gill", "ashley_hinson", "john_james", "max_miller", "maria_salazar", "nicholas_begich", "thomas_tiffany", "yassamin_ansari", "al_green", "harriet_hageman", "scott_desjarlais", "thomas_kean", "gabe_evans", "derrick_van_orden", "monica_de_la_cruz", "jefferson_van_drew", "jared_moskowitz", "marcy_kaptur", "tim_burchett", "eugene_vindman", "wesley_hunt", "abraham_hamadeh", "ralph_norman", "debbie_wasserman_schultz", "young_kim", "steve_cohen", "sharice_davids", "tom_barrett", "sara_jacobs", "eli_crane", "joyce_beatty", "hal_rogers", "darrell_issa", "ann_wagner", "hank_johnson", "ryan_zinke", "chris_smith", "madeleine_dean", "analilia_mejia", "nicole_malliotakis", "christian_menefee", "michael_turner", "patrick_ryan", "mike_thompson", "tim_moore", "beth_van_duyne", "rich_mccormick", "jennifer_kiggans", "hillary_scholten", "becca_balint", "paul_gosar", "charles_chuck_edwards", "chris_pappas", "julia_letlow"];
for (const pid of HOUSE_GAP) {
  const rows = FS.filter((s) => s.politician_id === pid);
  ok(rows.some((s) => new URL(s.url).pathname === "/" && /\.house\.gov$/.test(new URL(s.url).hostname)), `${pid}: own house.gov home page listed`);
  ok(rows.length >= 2, `${pid}: a second own-site page (press releases, issues, news or feed)`);
  ok(rows.every((s) => new URL(s.url).hostname === new URL(rows[0].url).hostname), `${pid}: every page is on one host`);
}
ok(FS.filter((s) => s.source_class === "official_feed").map((s) => s.politician_id).sort().join() === "ashley_hinson,hal_rogers,jared_moskowitz,jefferson_van_drew,jennifer_kiggans,max_miller,scott_desjarlais,vivek_ramaswamy,xavier_becerra", "feed rows: the House and campaign feeds that publish item text");
for (const pid of ["vivek_ramaswamy", "keisha_bottoms", "xavier_becerra", "darializa_chevalier", "amish_shah", "hannah_pingree"]) ok(FS.filter((s) => s.politician_id === pid).length >= 2, `${pid}: campaign home page plus an issues page`);

console.log("── 1c. Focus-list people still empty after the 2026-12-04 house.gov pass");
ok(FS.some((s) => s.politician_id === "ashley_hinson" && /\/issues$/.test(new URL(s.url).pathname) && s.source_class !== "official_feed"), "ashley_hinson: issues index (first-person policy blurbs)");
ok(FS.filter((s) => s.politician_id === "yassamin_ansari" && /\/issues\//.test(new URL(s.url).pathname)).length >= 4, "yassamin_ansari: own issue pages (affordability, climate, housing, immigration)");
ok(["border-immigration-enforcement", "health-care", "veterans-issues"].every((slug) => FS.some((s) => s.politician_id === "scott_desjarlais" && new URL(s.url).pathname === "/" + slug)), "scott_desjarlais: issue pages that do not use /issues/<slug> (so harvest missed them)");
ok(FS.filter((s) => s.politician_id === "jefferson_van_drew" && /IssueID=/.test(s.url)).length >= 6, "jefferson_van_drew: own issue pages linked from the home page");
ok(FS.some((s) => s.politician_id === "hal_rogers" && new URL(s.url).pathname === "/issues"), "hal_rogers: issues index");
ok(FS.some((s) => s.politician_id === "jennifer_kiggans" && s.source_class === "official_feed"), "jennifer_kiggans: WordPress news feed");
ok(FS.some((s) => s.politician_id === "vivek_ramaswamy" && s.source_class === "official_feed"), "vivek_ramaswamy: campaign news feed");
ok(FS.some((s) => s.politician_id === "xavier_becerra" && s.source_class === "official_feed"), "xavier_becerra: campaign news feed");
ok(FS.some((s) => s.politician_id === "victoria_broderick" && new URL(s.url).pathname === "/issues"), "victoria_broderick: /issues (the platform page is a JS shell)");
ok(FS.some((s) => s.politician_id === "david_jolly" && s.box_blocked), "david_jolly: still marked box_blocked");

console.log("── 1d. 2026-12-11 audit: bio / issue pages for focus-list people with zero cards");
const AUDIT_PIDS = ["vance", "bessent", "mehmet_oz", "jerome_powell", "kim_reynolds", "josh_shapiro", "tim_walz", "mikie_sherrill", "jb_pritzker", "xavier_becerra", "jocelyn_benson", "peggy_flanagan", "victoria_broderick", "tina_kotek", "ratcliffe", "trump", "rubio"];
for (const pid of AUDIT_PIDS) {
  ok(focus.has(pid), `${pid}: on the focus list`);
  const rows = FS.filter((s) => s.politician_id === pid);
  ok(rows.length >= 1, `${pid}: has a new row`);
  ok(rows.some((s) => /\.gov$|\.gov\/|^https:\/\/[^/]+\.(gov|org|com)\//.test(s.url)), `${pid}: official or campaign url`);
}
ok(FS.some((s) => s.politician_id === "rubio" && s.url === "https://www.state.gov/biographies/marco-rubio/" && s.box_blocked), "rubio: state.gov bio, marked box_blocked (403 to plain curl)");
ok(FS.some((s) => s.politician_id === "trump" && s.url === "https://www.whitehouse.gov/administration/donald-j-trump/"), "trump: whitehouse.gov bio");
ok(!FS.some((s) => /wikipedia\.org/.test(s.url)), "no Wikipedia page used as a card source");
ok(["dunleavy", "bondi", "noem", "john_sununu", "hegseth"].every((pid) => !FS.some((s) => s.politician_id === pid && /2026-12-11/.test(s.found_on))), "stale-office and blocked people were not given a guessed page");

console.log("── 1e. 2026-12-11 batch 2: more pages for zero-card people (separate list)");
const B2 = types.FOCUS_LIST_SOURCES_BATCH2;
ok(Array.isArray(B2) && B2.length >= 20, "batch 2 list exists");
ok(B2.every((s) => FS.includes(s)), "every batch 2 row is merged into FOCUS_LIST_SOURCES");
const B2_PIDS = ["mike_bost", "jennifer_kiggans", "kelly_loeffler", "maura_healey", "phil_weiser"];
for (const pid of B2_PIDS) ok(B2.some((s) => s.politician_id === pid), `${pid}: has a batch 2 page`);
ok(B2.every((s) => B2_PIDS.includes(s.politician_id)), "batch 2 only lists the five people it names");
ok(B2.every((s) => !s.box_blocked && !s.source_class), "batch 2 rows are plain pages that loaded for the crawler's own user agent (no box_blocked, no feeds)");
ok(["dunleavy", "bondi", "noem", "hegseth", "duffy", "lutnick", "patel", "mcmahon", "vivek_ramaswamy", "zohran_mamdani", "john_sununu"].every((pid) => !B2.some((s) => s.politician_id === pid)), "blocked, stale-office and page-less people were not given a guessed page");
for (const s of B2) { try { const u = new URL(s.url); ok(u.protocol === "https:" && !/[?#]/.test(s.url), `${s.url}: clean https url`); } catch { ok(false, `${s.url}: parses`); } }

console.log("── 1f. 2026-12-11 batch 3: Wayback Machine copies of pages the crawler cannot load");
const B3 = types.FOCUS_LIST_SOURCES_BATCH3;
ok(Array.isArray(B3) && B3.length >= 10, "batch 3 list exists");
ok(B3.every((s) => FS.includes(s)), "every batch 3 row is merged into FOCUS_LIST_SOURCES");
ok(/^\d{4}-\d{2}-\d{2}$/.test(types.FOCUS_LIST_SOURCES_BATCH3_CHECKED), "batch 3 check date recorded");
const B3_PIDS = ["lutnick", "patel", "mcmahon", "andy_beshear", "laura_kelly", "kelly_ayotte", "abdul_el_sayed", "david_jolly", "vivek_ramaswamy"];
ok(B3.every((s) => B3_PIDS.includes(s.politician_id)) && B3_PIDS.every((pid) => B3.some((s) => s.politician_id === pid)), "batch 3 lists exactly the nine people it names");
for (const pid of B3_PIDS) ok(B3.filter((s) => s.politician_id === pid).length <= 2, pid + ": at most two archive pages (the archive is one host with its own rate limit)");
for (const s of B3) {
  const m = /^https:\/\/web\.archive\.org\/web\/(\d{14})id_\/(https:\/\/[^?#\s]+)$/.exec(s.url);
  ok(!!m, s.url + ": exact-copy archive address (14-digit timestamp, id_, https original)");
  if (!m) continue;
  ok(s.found_on === m[2], s.url + ": found_on is the live page the copy was taken of");
  const host = new URL(m[2]).hostname.replace(/^www\./, "");
  const date = m[1].slice(0, 4) + "-" + m[1].slice(4, 6) + "-" + m[1].slice(6, 8);
  ok(s.source_type.includes("Wayback Machine copy of " + host + ", " + date), s.url + ": source type names the archive, the live host and the copy date");
  ok(m[1] <= "20261211235959", s.url + ": copy is dated on or before 2026-12-11");
  ok(!s.box_blocked && !s.source_class, s.url + ": plain page row");
  ok(!BAD_HOST.test(new URL(m[2]).hostname), s.url + ": the copied page is not a news or social host");
  if (/^campaign/.test(s.source_type)) ok(/\(the politician's own\)$/.test(s.source_type), s.url + ": a campaign copy says it is the politician's own site");
  else ok(/^official /.test(s.source_type) && /\.gov$/.test(new URL(m[2]).hostname), s.url + ": an official copy is of a .gov page");
  ok(locker.isCampaignOrOfficial(s.source_type, s.url), s.url + ": counts as a campaign or official page");
}
ok(["hegseth", "duffy", "zohran_mamdani", "bill_lee", "jim_tressel", "mike_dewine", "john_sununu", "vought", "dunleavy", "bondi", "noem"].every((pid) => !B3.some((s) => s.politician_id === pid)), "people whose copies hold no stance text, and stale-office people, were not given a page");
ok(!B3.some((s) => /iamformamdani|nrsc\.org/.test(s.url) || /iamformamdani|nrsc\.org/.test(s.found_on)), "independent supporter and party committee sites are not used");


console.log("── 1g. 2026-12-12 batch 4: Blanche press releases + eight Nov. 3, 2026 winners hand-added to Group B");
const B4 = types.FOCUS_LIST_SOURCES_BATCH4;
ok(Array.isArray(B4) && B4.length === 28, "batch 4 list exists with 28 rows (" + (B4 || []).length + ")");
ok(B4.every((s) => FS.includes(s)), "every batch 4 row is merged into FOCUS_LIST_SOURCES");
ok(types.FOCUS_LIST_SOURCES_BATCH4_CHECKED === "2026-12-12", "batch 4 check date recorded");
const B4_WINNERS = ["mark_lamb", "ben_mcadams", "mike_mazzei", "frederick_haynes", "tanya_miller", "eli_savit", "joanna_mendoza", "jasmine_clark"];
const B4_PIDS = ["todd_blanche", ...B4_WINNERS];
ok(B4.every((s) => B4_PIDS.includes(s.politician_id)) && B4_PIDS.every((pid) => B4.some((s) => s.politician_id === pid)), "batch 4 lists exactly the nine people it names");
ok(B4.filter((s) => s.politician_id === "todd_blanche").length === 4 && B4.filter((s) => s.politician_id === "todd_blanche").every((s) => new URL(s.url).hostname === "www.justice.gov" && /^\/opa\/pr\//.test(new URL(s.url).pathname) && /^official Justice Department press release/.test(s.source_type)), "todd_blanche: four official justice.gov press releases");
for (const pid of B4_WINNERS) ok(focus.has(pid), pid + ": hand-added to the focus list");
for (const s of B4) {
  try { const u = new URL(s.url); ok(u.protocol === "https:" && !/[?#]/.test(s.url) && u.hostname !== "web.archive.org", s.url + ": clean https url on the live site"); } catch { ok(false, s.url + ": parses"); }
  ok(!s.box_blocked && !s.source_class, s.url + ": plain page row");
  if (B4_WINNERS.includes(s.politician_id)) ok(/^campaign /.test(s.source_type), s.url + ": a winner's row is the person's own campaign page");
}
ok(!B4.some((s) => /marklamb\.us\/news$|congressional-priorities|haynesforcongress\.com\/issues|tanyaforgeorgia\.com\/$|joannamendoza\.com\/issues\/$/.test(s.url)), "pages with misleading or no stance reads are left out");
ok(["christine_drazan", "lynne_walz", "cinde_warmington", "jennifer_balkcom", "helena_foulkes", "zack_mullock", "david_pepper", "kc_ohaebosim", "jerry_carl", "ralph_alvarado"].every((pid) => !B4.some((s) => s.politician_id === pid)), "people who lost, or whose pages were gone, empty, joint or blocked, were not added, or (Aaron Bean) is the resolver test example of a member with no pages");


console.log("── 1j. 2026-12-13 batch 7: 25 more sitting House members with zero cards, official house.gov pages");
const B7 = types.FOCUS_LIST_SOURCES_BATCH7;
const B7_HOST = {"jeff_hurd":"hurd.house.gov","jim_costa":"costa.house.gov","jimmy_panetta":"panetta.house.gov","jimmy_patronis":"patronis.house.gov","john_larson":"larson.house.gov","john_mannion":"mannion.house.gov","john_mcguire":"mcguire.house.gov","john_moolenaar":"moolenaar.house.gov","john_rutherford":"rutherford.house.gov","josh_harder":"harder.house.gov","josh_riley":"riley.house.gov","juan_ciscomani":"ciscomani.house.gov","julia_brownley":"juliabrownley.house.gov","julie_johnson":"juliejohnson.house.gov","keith_self":"keithself.house.gov","kevin_mullin":"kevinmullin.house.gov","laura_gillen":"gillen.house.gov","laurel_lee":"laurellee.house.gov","linda_sanchez":"lindasanchez.house.gov","marc_veasey":"veasey.house.gov","mark_amodei":"amodei.house.gov","mark_harris":"markharris.house.gov","michael_baumgartner":"baumgartner.house.gov","michael_rulli":"rulli.house.gov","mike_carey":"carey.house.gov"};
const B7_PIDS = Object.keys(B7_HOST);
ok(Array.isArray(B7) && B7.length === 129, "batch 7 list exists with 129 rows (" + (B7 || []).length + ")");
ok(B7.every((s) => FS.includes(s)), "every batch 7 row is merged into FOCUS_LIST_SOURCES");
ok(types.FOCUS_LIST_SOURCES_BATCH7_CHECKED === "2026-12-13", "batch 7 check date recorded");
ok(B7_PIDS.length === 25 && B7.every((s) => B7_PIDS.includes(s.politician_id)) && B7_PIDS.every((pid) => B7.some((s) => s.politician_id === pid)), "batch 7 lists exactly the 25 people it names");
for (const pid of B7_PIDS) {
  const rows = B7.filter((s) => s.politician_id === pid);
  ok(rows.length >= 3 && rows.length <= 6, pid + ": 3 to 6 pages (" + rows.length + ")");
  ok(rows.every((s) => new URL(s.url).hostname === B7_HOST[pid]), pid + ": every page is on the member's own house.gov site");
  ok(core.ROSTER.some((r) => r.politician_id === pid), pid + ": is on the roster, so the pages attach to a row");
}
for (const s of B7) {
  const u = new URL(s.url);
  ok(u.protocol === "https:" && !/[?#]/.test(s.url) && u.hostname.endsWith(".house.gov"), s.url + ": clean https house.gov url");
  ok(!s.box_blocked && !s.source_class, s.url + ": plain page row");
  ok(/^official House (biography|issues|issue) page/.test(s.source_type), s.url + ": labelled as an official House page");
  ok(s.found_on === "https://" + u.hostname + "/", s.url + ": linked from the member's own home page");
}
ok(["aaron_bean", "jennifer_kiggans", "bob_menendez", "robert_menendez"].every((pid) => !B7.some((s) => s.politician_id === pid)), "Aaron Bean (resolver test example) and Jennifer Kiggans were not added");
// Same-surname sites that belong to another member must not be used (andy harris, carol miller, roger williams, mike kelly, andy biggs, john carter).
ok(["harris.house.gov", "miller.house.gov", "williams.house.gov", "biggs.house.gov"].every((h) => !B7.some((s) => new URL(s.url).hostname === h)) && !B7.some((s) => s.politician_id === "robin_kelly" && new URL(s.url).hostname === "kelly.house.gov"), "no batch 7 page is on a different member's same-surname site");
ok(!B7.some((s) => FS.filter((x) => x !== s).some((x) => x.url === s.url)), "no batch 7 page is listed twice");

console.log("── 1k. 2026-12-13 skip-list batch 1: 25 people the campaign-site finder found nothing for, own campaign pages found by hand");
const SK = types.FOCUS_LIST_SOURCES_SKIPLIST1;
const SK_HOST = {"ace_parsi":"www.aceforcongress.com","ahsen_malik":"ahsenmalik.com","alan_jimenez":"alanforutah.com","blake_townsend":"www.blakeforhouse36.com","brad_barnhill":"electbarnhill.net","brian_miller":"www.miller4congress.com","christine_drazan":"www.christinefororegon.com","collin_corbett":"collinforil.com","cynthia_wirth":"wirth4congress.com","david_chappell":"davidforutah.com","gromlich":"www.mattgromlichforcongress.com","guy_meilleur":"guy4nc.org","kevin_craig":"kevincraig.us","larry_marker":"larrymarker.com","lisa_kinney":"lisakinneyforcongress.com","michael_quirk":"www.michaelquirkforcongress.com","missi_hesketh":"www.missiformo.com","pat_dixon":"patdixon.org","patti_adair":"www.pattiforcongress.com","priscilla_gonzalez":"prisforcongress.com","shawn_harris":"www.shawnforgeorgia.com","steven_john":"chaplainstevenstjohnforcongress.com","tessa_hodge":"www.tessaforca.com","thomas_stalcup":"tomstalcup.com","trina_swanson":"trinaforcongress.com"};
const SK_PIDS = Object.keys(SK_HOST);
const SK_ATT = JSON.parse(readFileSync(new URL("../db/discovery-attempted-nov18.json", import.meta.url), "utf8")).attempted;
ok(Array.isArray(SK) && SK.length === 103, "skip-list batch 1 has 103 rows (" + (SK || []).length + ")");
ok(SK.every((s) => FS.includes(s)), "every skip-list batch 1 row is merged into FOCUS_LIST_SOURCES");
ok(types.FOCUS_LIST_SOURCES_SKIPLIST1_CHECKED === "2026-12-13", "skip-list batch 1 check date recorded");
ok(SK_PIDS.length === 25 && SK.every((s) => SK_PIDS.includes(s.politician_id)) && SK_PIDS.every((pid) => SK.some((s) => s.politician_id === pid)), "skip-list batch 1 lists exactly the 25 people it names");
for (const pid of SK_PIDS) {
  const r = SK.filter((s) => s.politician_id === pid);
  ok(r.length >= 2 && r.length <= 6, pid + ": 2 to 6 pages (" + r.length + ")");
  ok(r.every((s) => new URL(s.url).hostname === SK_HOST[pid]), pid + ": every page is on the person's own campaign site");
  ok(core.ROSTER.some((x) => x.politician_id === pid), pid + ": is on the roster");
  ok(!!SK_ATT[pid], pid + ": is on the 2026-11-18 finder skip list");
  ok(!FS.some((s) => s.politician_id === pid && !SK.includes(s)), pid + ": had no other focus-list rows");
}
for (const s of SK) {
  const u = new URL(s.url);
  ok(u.protocol === "https:" && !/[?#]/.test(s.url), s.url + ": clean https url");
  ok(!BAD_HOST.test(u.hostname) && !/\.house\.gov$/.test(u.hostname), s.url + ": not a news, social or house.gov host");
  ok(!s.box_blocked && !s.source_class, s.url + ": plain page row");
  ok(/^campaign issue page \(.+\) \(the politician's own\)$/.test(s.source_type), s.url + ": labelled as the politician's own campaign page");
  ok(s.found_on === u.origin + "/", s.url + ": found_on is the site's home page");
}
ok(!SK.some((s) => FS.filter((x) => x !== s).some((x) => x.url === s.url)), "no skip-list batch 1 page is listed twice");

console.log("── 1l. 2026-12-13 skip-list batch 2: 22 more people the campaign-site finder found nothing for, own pages found by hand");
const SK2 = types.FOCUS_LIST_SOURCES_SKIPLIST2;
const SK2_HOST = {"alfieri_id":"www.joeforidaho.com","arbit_mi":"noahformi.com","bakeberg_mn":"benbakebergmn.com","berbeco_vt":"www.daisyforwinooski.com","bolick_az":"bolickforarizona.com","bos_lun_vt":"michelleforvt.com","bob_marshall_co":"www.bob4colorado.com","bumstead_mi":"www.senatorjonbumstead.com","byrnes_mi":"www.erinbyrnesmi.com","carris_duncan_vt":"www.ecarrisduncan.com","cavanagh_mi":"www.maryformichigan.com","claman_ak":"www.mattclaman.com","coffia_mi":"betsycoffia.com","conlin_mi":"www.conlinforstaterep.com","cori_bush":"www.coribush.org","dippel_mn":"dippelformn.com","deboer_mi":"nancydeboer.com","donahue_vt":"representativeannedonahue.blogspot.com","dungan_ne":"georgefornebraska.com","flanell_co":"avaforcolorado.com","gray_jackson_ak":"www.friendsofelvi.com","jamaal_bowman":"www.bowmanforcongress.com"};
const SK2_PIDS = Object.keys(SK2_HOST);
const SK2_ATT = JSON.parse(readFileSync(new URL("../db/discovery-attempted-nov18.json", import.meta.url), "utf8")).attempted;
ok(Array.isArray(SK2) && SK2.length === 70, "skip-list batch 2 has 70 rows (" + (SK2 || []).length + ")");
ok(SK2.every((s) => FS.includes(s)), "every skip-list batch 2 row is merged into FOCUS_LIST_SOURCES");
ok(types.FOCUS_LIST_SOURCES_SKIPLIST2_CHECKED === "2026-12-13", "skip-list batch 2 check date recorded");
ok(SK2_PIDS.length === 22 && SK2.every((s) => SK2_PIDS.includes(s.politician_id)) && SK2_PIDS.every((pid) => SK2.some((s) => s.politician_id === pid)), "skip-list batch 2 lists exactly the 22 people it names");
ok(!SK2_PIDS.some((pid) => SK.some((s) => s.politician_id === pid)), "no one is in both skip-list batch 1 and batch 2");
for (const pid of SK2_PIDS) {
  const r = SK2.filter((s) => s.politician_id === pid);
  ok(r.length >= 2 && r.length <= 6, pid + ": 2 to 6 pages (" + r.length + ")");
  ok(r.every((s) => new URL(s.url).hostname === SK2_HOST[pid]), pid + ": every page is on the person's own campaign site");
  ok(core.ROSTER.some((x) => x.politician_id === pid), pid + ": is on the roster");
  ok(!!SK2_ATT[pid], pid + ": is on the 2026-11-18 finder skip list");
  ok(!FS.some((s) => s.politician_id === pid && !SK2.includes(s)), pid + ": had no other focus-list rows");
}
for (const s of SK2) {
  const u = new URL(s.url);
  ok(u.protocol === "https:" && !/[?#]/.test(s.url), s.url + ": clean https url");
  ok(!BAD_HOST.test(u.hostname) && !/\.house\.gov$/.test(u.hostname), s.url + ": not a news, social or house.gov host");
  ok(!s.box_blocked && !s.source_class, s.url + ": plain page row");
  ok(/^campaign issue page \(.+\) \(the politician's own\)$/.test(s.source_type), s.url + ": labelled as the politician's own campaign page");
  ok(s.found_on === u.origin + "/", s.url + ": found_on is the site's home page");
}
ok(!SK2.some((s) => FS.filter((x) => x !== s).some((x) => x.url === s.url)), "no skip-list batch 2 page is listed twice");

console.log("── 1m. 2026-12-14 batch 8: 25 more sitting House members with zero cards, official house.gov pages");
const B8 = types.FOCUS_LIST_SOURCES_BATCH8;
const B8_HOST = {"mike_kelly":"kelly.house.gov","pete_sessions":"sessions.house.gov","pete_stauber":"stauber.house.gov","riley_moore":"rileymoore.house.gov","robert_aderholt":"aderholt.house.gov","robert_onder":"onder.house.gov","sarah_elfreth":"elfreth.house.gov","scott_fitzgerald":"fitzgerald.house.gov","scott_peters":"scottpeters.house.gov","seth_magaziner":"magaziner.house.gov","shontel_brown":"shontelbrown.house.gov","stephen_lynch":"lynch.house.gov","sylvia_garcia":"sylviagarcia.house.gov","tracey_mann":"mann.house.gov","troy_nehls":"nehls.house.gov","vern_buchanan":"buchanan.house.gov","vince_fong":"fong.house.gov","warren_davidson":"davidson.house.gov","wesley_bell":"bell.house.gov","juan_vargas":"vargas.house.gov","ken_calvert":"calvert.house.gov","kim_schrier":"schrier.house.gov","kristen_mcdonald_rivet":"mcdonaldrivet.house.gov","nicholas_langworthy":"langworthy.house.gov","nicolas_lalota":"lalota.house.gov"};
const B8_PIDS = Object.keys(B8_HOST);
ok(Array.isArray(B8) && B8.length === 128, "batch 8 list exists with 128 rows (" + (B8 || []).length + ")");
ok(B8.every((s) => FS.includes(s)), "every batch 8 row is merged into FOCUS_LIST_SOURCES");
ok(types.FOCUS_LIST_SOURCES_BATCH8_CHECKED === "2026-12-14", "batch 8 check date recorded");
ok(B8_PIDS.length === 25 && B8.every((s) => B8_PIDS.includes(s.politician_id)) && B8_PIDS.every((pid) => B8.some((s) => s.politician_id === pid)), "batch 8 lists exactly the 25 people it names");
ok(!B8_PIDS.some((pid) => B7.some((s) => s.politician_id === pid) || types.FOCUS_LIST_SOURCES_BATCH5.some((s) => s.politician_id === pid) || types.FOCUS_LIST_SOURCES_BATCH6.some((s) => s.politician_id === pid)), "no one in batch 8 is also in batch 5, 6 or 7");
for (const pid of B8_PIDS) {
  const rows = B8.filter((s) => s.politician_id === pid);
  ok(rows.length >= 3 && rows.length <= 6, pid + ": 3 to 6 pages (" + rows.length + ")");
  ok(rows.every((s) => new URL(s.url).hostname === B8_HOST[pid]), pid + ": every page is on the member's own house.gov site");
  ok(core.ROSTER.some((r) => r.politician_id === pid), pid + ": is on the roster, so the pages attach to a row");
  ok(!FS.some((s) => s.politician_id === pid && !B8.includes(s)), pid + ": had no other focus-list rows");
}
for (const s of B8) {
  const u = new URL(s.url);
  ok(u.protocol === "https:" && !/[?#]/.test(s.url) && u.hostname.endsWith(".house.gov"), s.url + ": clean https house.gov url");
  ok(!s.box_blocked && !s.source_class, s.url + ": plain page row");
  ok(/^official House (biography|issues|issue) page/.test(s.source_type), s.url + ": labelled as an official House page");
  ok(s.found_on === "https://" + u.hostname + "/", s.url + ": linked from the member's own home page");
}
ok(["aaron_bean", "jennifer_kiggans", "bob_menendez", "robert_menendez"].every((pid) => !B8.some((s) => s.politician_id === pid)), "Aaron Bean (resolver test example) and Jennifer Kiggans were not added");
// Same-surname sites that belong to another member must not be used: kelly.house.gov is Mike Kelly, so Robin Kelly gets none.
ok(["robin_kelly", "troy_carter", "sheri_biggs", "nikema_williams", "mary_miller", "craig_goldman"].every((pid) => !B8.some((s) => s.politician_id === pid)), "no batch 8 page is on a different member's same-surname site");
ok(!B8.some((s) => FS.filter((x) => x !== s).some((x) => x.url === s.url)), "no batch 8 page is listed twice");

console.log("── 1h. 2026-12-12 batch 5: nine sitting House members with zero cards, official house.gov pages");
const B5 = types.FOCUS_LIST_SOURCES_BATCH5;
const B5_PIDS = ["michael_mccaul","adriano_espaillat","brad_sherman","andre_carson","ami_bera","andrew_ogles","brad_schneider","barry_loudermilk","raul_ruiz"];
ok(Array.isArray(B5) && B5.length === 49, "batch 5 list exists with 49 rows (" + (B5 || []).length + ")");
ok(B5.every((s) => FS.includes(s)), "every batch 5 row is merged into FOCUS_LIST_SOURCES");
ok(types.FOCUS_LIST_SOURCES_BATCH5_CHECKED === "2026-12-12", "batch 5 check date recorded");
ok(B5.every((s) => B5_PIDS.includes(s.politician_id)) && B5_PIDS.every((pid) => B5.some((s) => s.politician_id === pid)), "batch 5 lists exactly the nine people it names");
const B5_HOST = { michael_mccaul: "mccaul.house.gov", adriano_espaillat: "espaillat.house.gov", brad_sherman: "sherman.house.gov", andre_carson: "carson.house.gov", ami_bera: "bera.house.gov", andrew_ogles: "ogles.house.gov", brad_schneider: "schneider.house.gov", barry_loudermilk: "loudermilk.house.gov", raul_ruiz: "ruiz.house.gov" };
for (const pid of B5_PIDS) {
  const rows = B5.filter((s) => s.politician_id === pid);
  ok(rows.length >= 1 && rows.length <= 6, pid + ": 1 to 6 pages (" + rows.length + ")");
  ok(rows.every((s) => new URL(s.url).hostname === B5_HOST[pid]), pid + ": every page is on the member's own house.gov site");
  ok(core.ROSTER.some((r) => r.politician_id === pid), pid + ": is on the roster, so the pages attach to a row");
}
for (const s of B5) {
  const u = new URL(s.url);
  ok(u.protocol === "https:" && !/[?#]/.test(s.url) && u.hostname.endsWith(".house.gov"), s.url + ": clean https house.gov url");
  ok(!s.box_blocked && !s.source_class, s.url + ": plain page row");
  ok(/^official House (biography|issues|issue) page/.test(s.source_type), s.url + ": labelled as an official House page");
  ok(s.found_on === "https://" + u.hostname + "/", s.url + ": linked from the member's own home page");
}
ok(!B5.some((s) => /semiconductor-chips|espaillat\.house\.gov\/issues\/housing|IssueID=/.test(s.url)), "pages that answered 403 or need a query string are left out");
ok(["bob_menendez", "robert_menendez", "bill_huizenga", "ben_cline", "aaron_bean", "chuck_gray", "robert_short", "megan_degenfelder"].every((pid) => !B5.some((s) => s.politician_id === pid)), "people whose pages read nothing, were client-rendered or need a query string were not added, or (Aaron Bean) is the resolver test example of a member with no pages");
ok(!B5.some((s) => FS.filter((x) => x !== s).some((x) => x.url === s.url)), "no batch 5 page is listed twice");

console.log("── 1n. 2026-12-14 batch 9: 23 more House members (press releases) and 2 Wyoming statewide officials with zero cards");
const B9 = types.FOCUS_LIST_SOURCES_BATCH9;
const B9_HOST = {"carol_miller":"miller.house.gov","danny_davis":"davis.house.gov","mario_diaz_balart":"mariodiazbalart.house.gov","bill_huizenga":"huizenga.house.gov","lori_trahan":"trahan.house.gov","paul_tonko":"tonko.house.gov","brittany_pettersen":"pettersen.house.gov","c_franklin":"franklin.house.gov","clay_fuller":"fuller.house.gov","david_rouzer":"rouzer.house.gov","gwen_moore":"gwenmoore.house.gov","guy_reschenthaler":"reschenthaler.house.gov","j_correa":"correa.house.gov","jack_bergman":"bergman.house.gov","john_carter":"carter.house.gov","john_rose":"johnrose.house.gov","lizzie_fletcher":"fletcher.house.gov","mark_messmer":"messmer.house.gov","mary_scanlon":"scanlon.house.gov","matt_van_epps":"vanepps.house.gov","sean_casten":"casten.house.gov","valerie_hoyle":"hoyle.house.gov","veronica_escobar":"escobar.house.gov","megan_degenfelder":"edu.wyoming.gov","kristi_racines":"www.kristiracines.com"};
const B9_PIDS = Object.keys(B9_HOST);
const B9_WY = ["megan_degenfelder", "kristi_racines"];
ok(Array.isArray(B9) && B9.length === 116, "batch 9 list exists with 116 rows (" + (B9 || []).length + ")");
ok(B9.every((s) => FS.includes(s)), "every batch 9 row is merged into FOCUS_LIST_SOURCES");
ok(types.FOCUS_LIST_SOURCES_BATCH9_CHECKED === "2026-12-14", "batch 9 check date recorded");
ok(B9_PIDS.length === 25 && B9.every((s) => B9_PIDS.includes(s.politician_id)) && B9_PIDS.every((pid) => B9.some((s) => s.politician_id === pid)), "batch 9 lists exactly the 25 people it names");
const OTHER_BATCHES = ["FOCUS_LIST_SOURCES_BATCH5", "FOCUS_LIST_SOURCES_BATCH6", "FOCUS_LIST_SOURCES_BATCH7", "FOCUS_LIST_SOURCES_BATCH8", "FOCUS_LIST_SOURCES_SKIPLIST1", "FOCUS_LIST_SOURCES_SKIPLIST2"];
ok(!B9_PIDS.some((pid) => OTHER_BATCHES.some((k) => (types[k] || []).some((s) => s.politician_id === pid))), "no one in batch 9 is also in an earlier batch or skip list");
for (const pid of B9_PIDS) {
  const rows = B9.filter((s) => s.politician_id === pid);
  const wy = B9_WY.includes(pid);
  ok(rows.length >= (wy ? 2 : 3) && rows.length <= 6, pid + ": " + (wy ? "2" : "3") + " to 6 pages (" + rows.length + ")");
  ok(rows.every((s) => new URL(s.url).hostname === B9_HOST[pid]), pid + ": every page is on the person's own official or campaign host");
  ok(core.ROSTER.some((r) => r.politician_id === pid), pid + ": is on the roster, so the pages attach to a row");
  ok(!FS.some((s) => s.politician_id === pid && !B9.includes(s)), pid + ": had no other focus-list rows");
}
for (const s of B9) {
  const u = new URL(s.url);
  const house = /\.house\.gov$/.test(u.hostname);
  ok(u.protocol === "https:" && !u.hash && (!u.search || /^\/news\/documentsingle\.aspx$/i.test(u.pathname) && /^\?DocumentID=\d+$/.test(u.search)), s.url + ": clean https url (only a House DocumentID query is allowed)");
  ok(!s.box_blocked && !s.source_class, s.url + ": plain page row");
  if (house) {
    ok(s.source_type === "official House press release", s.url + ": labelled as an official House press release");
    ok(/^\/(media-center\/press-releases|media\/press-releases|news\/press-releases|press-releases|news\/documentsingle\.aspx)/i.test(u.pathname), s.url + ": is a press release path on the member's own house.gov site");
  } else {
    ok(/^(official state agency news release|campaign (About page|homepage) \(the politician's own\))$/.test(s.source_type), s.url + ": labelled as an official agency release or the person's own campaign page");
  }
  ok(s.found_on === "https://" + u.hostname + "/", s.url + ": found_on is the site's home page");
}
ok(B9.filter((s) => B9_WY.includes(s.politician_id)).every((s) => ["edu.wyoming.gov", "www.kristiracines.com"].includes(new URL(s.url).hostname)), "the two Wyoming officials use only their agency and own campaign hosts");
ok(["aaron_bean", "jennifer_kiggans", "robin_kelly", "troy_carter", "sheri_biggs", "nikema_williams", "mary_miller", "craig_goldman"].every((pid) => !B9.some((s) => s.politician_id === pid)), "resolver test example and same-surname wrong-member sites are not used");
ok(!B9.some((s) => FS.filter((x) => x !== s).some((x) => x.url === s.url)), "no batch 9 page is listed twice");

console.log("── 1o. 2026-12-14 batch 10: 19 more House members (press releases) with zero cards");
const B10 = types.FOCUS_LIST_SOURCES_BATCH10;
const B10_HOST = {"addison_mcdowell":"mcdowell.house.gov","ben_cline":"cline.house.gov","april_mcclain_delaney":"mcclaindelaney.house.gov","craig_goldman":"craiggoldman.house.gov","mary_miller":"marymiller.house.gov","nathaniel_moran":"moran.house.gov","norma_torres":"torres.house.gov","pat_fallon":"fallon.house.gov","randy_weber":"weber.house.gov","robert_menendez":"menendez.house.gov","robin_kelly":"robinkelly.house.gov","russell_fry":"fry.house.gov","sheri_biggs":"sheribiggs.house.gov","timothy_kennedy":"kennedy.house.gov","troy_balderson":"balderson.house.gov","troy_carter":"troycarter.house.gov","william_keating":"keating.house.gov","william_timmons":"timmons.house.gov","nikema_williams":"nikemawilliams.house.gov"};
const B10_PIDS = Object.keys(B10_HOST);
ok(Array.isArray(B10) && B10.length === 81, "batch 10 list exists with 81 rows (" + (B10 || []).length + ")");
ok(B10.every((s) => FS.includes(s)), "every batch 10 row is merged into FOCUS_LIST_SOURCES");
ok(types.FOCUS_LIST_SOURCES_BATCH10_CHECKED === "2026-12-14", "batch 10 check date recorded");
ok(B10_PIDS.length === 19 && B10.every((s) => B10_PIDS.includes(s.politician_id)) && B10_PIDS.every((pid) => B10.some((s) => s.politician_id === pid)), "batch 10 lists exactly the 19 people it names");
const OTHER_BATCHES_10 = ["FOCUS_LIST_SOURCES_BATCH5", "FOCUS_LIST_SOURCES_BATCH6", "FOCUS_LIST_SOURCES_BATCH7", "FOCUS_LIST_SOURCES_BATCH8", "FOCUS_LIST_SOURCES_BATCH9", "FOCUS_LIST_SOURCES_SKIPLIST1", "FOCUS_LIST_SOURCES_SKIPLIST2"];
ok(!B10_PIDS.some((pid) => OTHER_BATCHES_10.some((k) => (types[k] || []).some((s) => s.politician_id === pid))), "no one in batch 10 is also in an earlier batch or skip list");
for (const pid of B10_PIDS) {
  const rows = B10.filter((s) => s.politician_id === pid);
  ok(rows.length >= 3 && rows.length <= 6, pid + ": 3 to 6 pages (" + rows.length + ")");
  ok(rows.every((s) => new URL(s.url).hostname === B10_HOST[pid]), pid + ": every page is on the person's own official host");
  ok(core.ROSTER.some((r) => r.politician_id === pid), pid + ": is on the roster, so the pages attach to a row");
  ok(!FS.some((s) => s.politician_id === pid && !B10.includes(s)), pid + ": had no other focus-list rows");
}
for (const s of B10) {
  const u = new URL(s.url);
  ok(u.protocol === "https:" && !u.hash && (!u.search || /^\/news\/documentsingle\.aspx$/i.test(u.pathname) && /^\?DocumentID=\d+$/.test(u.search)), s.url + ": clean https url (only a House DocumentID query is allowed)");
  ok(!s.box_blocked && !s.source_class, s.url + ": plain page row");
  ok(/\.house\.gov$/.test(u.hostname), s.url + ": is on a house.gov site");
  ok(s.source_type === "official House press release", s.url + ": labelled as an official House press release");
  ok(/^\/(media-center\/press-releases|media\/press-releases|news\/press-releases|press-releases|news\/documentsingle\.aspx)/i.test(u.pathname) || u.hostname === "nikemawilliams.house.gov" && /^\/posts\/[a-z0-9-]+$/.test(u.pathname), s.url + ": is a press release path on the member's own house.gov site (Nikema Williams' site posts them under /posts/)");
  ok(s.found_on === "https://" + u.hostname + "/", s.url + ": found_on is the site's home page");
}
ok(["aaron_bean", "jennifer_kiggans", "brian_jack"].every((pid) => !B10.some((s) => s.politician_id === pid)), "resolver test example and members who did not pass the vetting are not used");
ok(!B10.some((s) => FS.filter((x) => x !== s).some((x) => x.url === s.url)), "no batch 10 page is listed twice");

console.log("── 1i. 2026-12-13 batch 6: 25 more sitting House members with zero cards, official house.gov pages");
const B6 = types.FOCUS_LIST_SOURCES_BATCH6;
const B6_HOST = {"andrea_salinas":"salinas.house.gov","brad_knott":"knott.house.gov","carlos_gimenez":"gimenez.house.gov","chuck_fleischmann":"fleischmann.house.gov","chuy_garcia":"chuygarcia.house.gov","claudia_tenney":"tenney.house.gov","clay_higgins":"clayhiggins.house.gov","cliff_bentz":"bentz.house.gov","dale_strong":"strong.house.gov","darin_lahood":"lahood.house.gov","darren_soto":"soto.house.gov","david_kustoff":"kustoff.house.gov","derek_schmidt":"schmidt.house.gov","diana_harshbarger":"harshbarger.house.gov","donald_norcross":"norcross.house.gov","dusty_johnson":"dustyjohnson.house.gov","dwight_evans":"evans.house.gov","erin_houchin":"houchin.house.gov","frederica_wilson":"wilson.house.gov","george_whitesides":"whitesides.house.gov","gilbert_cisneros":"cisneros.house.gov","glenn_ivey":"ivey.house.gov","grace_meng":"meng.house.gov","greg_stanton":"stanton.house.gov","janelle_bynum":"bynum.house.gov"};
const B6_PIDS = Object.keys(B6_HOST);
ok(Array.isArray(B6) && B6.length === 135, "batch 6 list exists with 135 rows (" + (B6 || []).length + ")");
ok(B6.every((s) => FS.includes(s)), "every batch 6 row is merged into FOCUS_LIST_SOURCES");
ok(types.FOCUS_LIST_SOURCES_BATCH6_CHECKED === "2026-12-13", "batch 6 check date recorded");
ok(B6_PIDS.length === 25 && B6.every((s) => B6_PIDS.includes(s.politician_id)) && B6_PIDS.every((pid) => B6.some((s) => s.politician_id === pid)), "batch 6 lists exactly the 25 people it names");
for (const pid of B6_PIDS) {
  const rows = B6.filter((s) => s.politician_id === pid);
  ok(rows.length >= 3 && rows.length <= 6, pid + ": 3 to 6 pages (" + rows.length + ")");
  ok(rows.every((s) => new URL(s.url).hostname === B6_HOST[pid]), pid + ": every page is on the member's own house.gov site");
  ok(core.ROSTER.some((r) => r.politician_id === pid), pid + ": is on the roster, so the pages attach to a row");
}
for (const s of B6) {
  const u = new URL(s.url);
  ok(u.protocol === "https:" && !/[?#]/.test(s.url) && u.hostname.endsWith(".house.gov"), s.url + ": clean https house.gov url");
  ok(!s.box_blocked && !s.source_class, s.url + ": plain page row");
  ok(/^official House (biography|issues|issue) page/.test(s.source_type), s.url + ": labelled as an official House page");
  ok(s.found_on === "https://" + u.hostname + "/", s.url + ": linked from the member's own home page");
}
ok(["aaron_bean", "craig_goldman", "bob_menendez", "robert_menendez", "jennifer_kiggans"].every((pid) => !B6.some((s) => s.politician_id === pid)), "Aaron Bean (resolver test example) and members with too few readable pages were not added");
ok(!B6.some((s) => FS.filter((x) => x !== s).some((x) => x.url === s.url)), "no batch 6 page is listed twice");

console.log("── 2. skipped");
for (const pid of SKIP) { ok(focus.has(pid), `${pid}: skipped member is on the focus list`); ok(!FS.some((s) => s.politician_id === pid), `${pid}: not in the rows`); }
const byId = new Map(core.ROSTER.map((r) => [r.politician_id, r]));
for (const pid of focus) {
  const r = byId.get(pid);
  const plannable = !!(r && ((r.sources || []).length || r.official));
  ok(plannable || SKIP.has(pid), `${pid}: plannable or listed as skipped`);
}

console.log("── 3. merged");
ok(core.FOCUS_SOURCES_APPLIED && core.FOCUS_SOURCES_MISSING.length === 0, "every row's member has a roster row");
const { RETIRED_SOURCES } = await import("../netlify/lib/raw-ingest-retired.mjs");
const retiredUrls = new Set(RETIRED_SOURCES.map((x) => String(x.url).replace(/\/+$/, "").toLowerCase()));
for (const s of FS) {
  const r = byId.get(s.politician_id);
  const hits = (r.sources || []).filter((x) => x.url === s.url);
  // A retired URL (raw-ingest-retired.mjs) is never re-attached, even from this list.
  if (retiredUrls.has(String(s.url).replace(/\/+$/, "").toLowerCase())) { ok(hits.length === 0, `${s.url}: retired, not re-attached to ${s.politician_id}'s row`); continue; }
  ok(hits.length === 1, `${s.url}: once in ${s.politician_id}'s row`);
  if (s.source_class === "youtube") ok(hits[0]?.source_class === "youtube" && hits[0]?.channel_id === s.channel_id, `${s.url}: merged as a youtube channel`);
  if (s.source_class === "official_feed") ok(hits[0]?.source_class === "official_feed" && hits[0]?.source_id === "official-feed", `${s.url}: merged as an official feed`);
  if (hits[0]?.source_id?.startsWith("focus-list-")) ok(hits[0].source_tier === 1, `${s.url}: tier 1`);
  const ids = (r.sources || []).map((x) => x.source_id).filter(Boolean);
  ok(new Set(ids).size === ids.length, `${s.politician_id}: source ids unique`);
}
const off = execFileSync(process.execPath, ["--input-type=module", "-e",
  "const c=await import('./netlify/lib/raw-ingest-core.mjs');process.stdout.write('\\n'+JSON.stringify(c.FOCUS_SOURCES_APPLIED)+' '+c.ROSTER.find(r=>r.politician_id==='pappas'||r.politician_id==='chris_pappas').sources?.some(s=>String(s.source_id).startsWith('focus-list-')))"],
  { env: { ...process.env, PDX_RAW_INGEST_NO_FOCUS_SOURCES: "1" }, encoding: "utf8" }).trim().split("\n").pop();
ok(/^false (false|undefined)$/.test(off), `off switch leaves the pages out (${off})`);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
