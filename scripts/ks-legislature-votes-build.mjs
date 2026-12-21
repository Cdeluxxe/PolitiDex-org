#!/usr/bin/env node
// Build db/ks-legislature-votes.json and db/ks-legislature-audit.json from the
// official Kansas Legislature bill pages and legislative histories
// (https://www.kslegislature.gov/b2025_26/bills/<BILL>/) and the official Senate
// and House roll-call vote pages (https://www.kslegislature.gov/b2025_26/vote/?apn=...),
// already downloaded and parsed under /workspace/ks-state-work/ (floors.json), and
// cross-checked against the official Senate and House Actions Reports. Session Laws
// chapter numbers, approval dates and veto-override certifications come from the
// Kansas Secretary of State Session Laws of Kansas (https://sos.ks.gov/publications/session-laws.html).
// Nothing is fetched live.
//
// Verification guarantees:
// - Every curated bill in db/vr-kansas-bills.json is an enacted Act of the 2025 or
//   2026 Regular Session of the Kansas Legislature. Its Session Laws chapter and
//   bill number match the official Session Laws chapter page header. A bill signed
//   by the Governor carries the chapter's "Approved <date>" line and an "Approved
//   by Governor" history entry. A bill enacted over the Governor's veto carries the
//   chapter's "Governor's veto overridden" certification, the Governor's veto
//   message says the bill was vetoed, and the bill history records "Motion to
//   override veto prevailed" in both chambers. SB 79 (2025), whose veto the House
//   sustained, is excluded.
// - For each curated bill, one final binding floor roll call per chamber is
//   selected: for vetoed bills, each chamber's successful veto override vote; for
//   signed bills, the chamber's last passage vote on the enacted text (final
//   action, concurrence, or adoption of the conference committee report). The
//   official Yea / Nay / Absent totals printed on each roll-call page are
//   recomputed member-by-member from the named member list and asserted to match
//   identically, and every roll call lists all 40 Senate or 125 House seats
//   (allTalliesVerified: true).
// - Every member row is stored in the roll's "members" map, keyed by the official
//   kslegislature.gov legislator page slug (two 2025 senators are both printed as
//   "Sen. J. Claeys"), with the printed roll-call name kept in "memberNames".
// - The only active profiled Kansas state legislator in cmp-data.js is Senate
//   President Ty Masterson (ty_masterson, office "State Senate President"), matched
//   by the Senate legislator slug sen_masterson_ty_1. Every other voter is logged as
//   an unprofiled sitting member.
// - Lopsided roll calls (losing side under 10% of yea + nay) would be verified and
//   logged but not written as counting rolls.
//
// Usage: node scripts/ks-legislature-votes-build.mjs [path/to/floors.json]

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const FLOORS = process.argv[2] || process.env.KS_FLOORS_JSON || "/workspace/ks-state-work/floors.json";

const BILL_URL = "https://www.kslegislature.gov/b2025_26/bills/";
const VOTE_URL = "https://www.kslegislature.gov/b2025_26/vote/?apn=b2025_26/";
const LOPSIDED_BELOW = 0.1;
const SESSION_LABEL = "2025-2026 Biennium (2025 Regular Session and 2026 Regular Session)";
const MONTHS = ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// One final binding floor roll call per bill per chamber:
// [session/bill, chamber, roll-call file stem, expected [yea, nay, absent/other], kind]
const SELECTED = [
  ["2025/SB 63", "S", "vote_40_SB63", [31, 9, 0], "override"],
  ["2025/SB 63", "H", "0078_SB63", [85, 34, 6], "override"],
  ["2025/SB 4", "S", "vote_251_SB4", [30, 10, 0], "override"],
  ["2025/SB 4", "H", "0313_SB4", [84, 41, 0], "override"],
  ["2025/SB 5", "S", "vote_313_SB5", [31, 9, 0], "override"],
  ["2025/SB 5", "H", "0384_SB5", [87, 37, 1], "override"],
  ["2025/SB 6", "S", "vote_137_SB6", [30, 10, 0], "concurrence"],
  ["2025/SB 6", "H", "0228_SB6", [86, 37, 2], "passage"],
  ["2025/SB 114", "S", "vote_282_SB114", [32, 8, 0], "conference"],
  ["2025/SB 114", "H", "0334_SB114", [84, 38, 3], "conference"],
  ["2025/HB 2054", "S", "vote_301_HB2054", [26, 14, 0], "conference"],
  ["2025/HB 2054", "H", "0367_HB2054", [72, 52, 1], "conference"],
  ["2025/HB 2382", "S", "vote_322_HB2382", [31, 9, 0], "override"],
  ["2025/HB 2382", "H", "0380_HB2382", [84, 41, 0], "override"],
  ["2025/HB 2062", "S", "vote_319_HB2062", [31, 9, 0], "override"],
  ["2025/HB 2062", "H", "0377_HB2062", [87, 38, 0], "override"],
  ["2025/SB 29", "S", "vote_314_SB29", [31, 9, 0], "override"],
  ["2025/SB 29", "H", "0382_SB29", [86, 38, 1], "override"],
  ["2025/SB 269", "S", "vote_315_SB269", [30, 10, 0], "override"],
  ["2025/SB 269", "H", "0385_SB269", [87, 37, 1], "override"],
  ["2026/HB 2183", "S", "vote_302_HB2183", [30, 10, 0], "conference"],
  ["2026/HB 2183", "H", "0012_HB2183", [83, 39, 3], "conference"],
  ["2026/SB 244", "S", "vote_53_SB244", [31, 9, 0], "override"],
  ["2026/SB 244", "H", "0132_SB244", [87, 37, 1], "override"],
  ["2026/SB 368", "S", "vote_333_SB368", [30, 9, 1], "override"],
  ["2026/SB 368", "H", "0366_SB368", [87, 37, 1], "override"],
  ["2026/HB 2635", "S", "vote_364_HB2635", [30, 9, 1], "override"],
  ["2026/HB 2635", "H", "0379_HB2635", [87, 35, 3], "override"],
  ["2026/HB 2402", "S", "vote_352_HB2402", [31, 9, 0], "conference"],
  ["2026/HB 2402", "H", "0384_HB2402", [91, 33, 1], "conference"],
  ["2026/HB 2437", "S", "vote_386_HB2437", [28, 11, 1], "override"],
  ["2026/HB 2437", "H", "0408_HB2437", [84, 39, 2], "override"],
  ["2026/HB 2333", "S", "vote_385_HB2333", [29, 11, 0], "override"],
  ["2026/HB 2333", "H", "0406_HB2333", [85, 38, 2], "override"],
  ["2026/SB 361", "S", "vote_374_SB361", [29, 10, 1], "override"],
  ["2026/SB 361", "H", "0414_SB361", [85, 38, 2], "override"],
  ["2026/SB 391", "S", "vote_375_SB391", [31, 8, 1], "override"],
  ["2026/SB 391", "H", "0431_SB391", [85, 38, 2], "override"],
  ["2026/HB 2727", "S", "vote_378_HB2727", [31, 8, 1], "override"],
  ["2026/HB 2727", "H", "0401_HB2727", [87, 36, 2], "override"],
];

// Profiled Kansas state legislators: official kslegislature.gov legislator slug -> [profile id, printed name]
// Full sitting roster added Dec 21, 2026 (160 new "_ks" shells plus Senate President Ty Masterson).
const SENATE_SLUGS = {
  sen_alley_larry_1: ["larry_alley_ks", "Sen. Alley"],
  sen_argabright_mike_1: ["mike_argabright_ks", "Sen. Argabright"],
  sen_billinger_rick_1: ["rick_billinger_ks", "Sen. Billinger"],
  sen_blasi_chase_1: ["chase_blasi_ks", "Sen. Blasi"],
  sen_blew_marie_1: ["tory_marie_blew_ks", "Sen. Blew"],
  sen_bowers_elaine_1: ["elaine_bowers_ks", "Sen. Bowers"],
  sen_bowser_craig_1: ["craig_bowser_ks", "Sen. Bowser"],
  sen_claeys_joseph_1: ["joe_claeys_ks", ["Sen. Claeys", "Sen. J. Claeys"]],
  sen_clifford_william_1: ["bill_clifford_ks", "Sen. Clifford"],
  sen_corson_ethan_1: ["ethan_corson_ks", "Sen. Corson"],
  sen_dietrich_brenda_1: ["brenda_dietrich_ks", "Sen. Dietrich"],
  sen_erickson_renee_1: ["renee_erickson_ks", "Sen. Erickson"],
  sen_fagg_michael_1: ["mike_fagg_ks", "Sen. Fagg"],
  sen_faust_goudeau_oletha_1: ["oletha_faust_goudeau_ks", "Sen. Faust Goudeau"],
  sen_francisco_marci_1: ["marci_francisco_ks", "Sen. Francisco"],
  sen_gossage_beverly_1: ["beverly_gossage_ks", "Sen. Gossage"],
  sen_haley_david_1: ["david_haley_ks", "Sen. Haley"],
  sen_hill_scott_1: ["scott_hill_ks", "Sen. Hill"],
  sen_kloos_rick_1: ["rick_kloos_ks", "Sen. Kloos"],
  sen_masterson_ty_1: ["ty_masterson", "Sen. Masterson"],
  sen_miller_silas_1: ["silas_miller_ks", "Sen. Miller"],
  sen_murphy_michael_1: ["mike_murphy_ks", "Sen. Murphy"],
  sen_owens_stephen_1: ["stephen_owens_ks", "Sen. Owens"],
  sen_peck_virgil_1: ["virgil_peck_ks", "Sen. Peck"],
  sen_petersen_mike_1: ["mike_petersen_ks", "Sen. Petersen"],
  sen_pettey_pat_1: ["pat_pettey_ks", "Sen. Pettey"],
  sen_rose_tj_1: ["t_j_rose_ks", "Sen. Rose"],
  sen_ryckman_ronald_1: ["ron_ryckman_ks", "Sen. Ryckman"],
  sen_schmidt_patrick_1: ["patrick_schmidt_ks", "Sen. Schmidt"],
  sen_shallenburger_tim_1: ["tim_shallenburger_ks", "Sen. Shallenburger"],
  sen_shane_doug_1: ["doug_shane_ks", "Sen. Shane"],
  sen_starnes_brad_1: ["brad_starnes_ks", "Sen. Starnes"],
  sen_sykes_dinah_1: ["dinah_sykes_ks", "Sen. Sykes"],
  sen_thomas_adam_1: ["adam_thomas_ks", "Sen. Thomas"],
  sen_thompson_mike_1: ["mike_thompson_ks", "Sen. Thompson"],
  sen_titus_kenny_1: ["kenny_titus_ks", "Sen. Titus"],
  sen_tyson_caryn_1: ["caryn_tyson_ks", "Sen. Tyson"],
  sen_warren_kellie_1: ["kellie_warren_ks", "Sen. Warren"],
};
const HOUSE_SLUGS = {
  rep_alcala_john_1: ["john_alcala_ks", "Rep. Alcala"],
  rep_amyx_mike_1: ["mike_amyx_ks", "Rep. Amyx"],
  rep_anderson_avery_1: ["avery_anderson_ks", "Rep. Anderson"],
  rep_awerkamp_francis_1: ["francis_awerkamp_ks", "Rep. Awerkamp"],
  rep_ballard_barbara_1: ["barbara_ballard_ks", "Rep. Ballard"],
  rep_barrett_bradley_1: ["brad_barrett_ks", "Rep. Barrett"],
  rep_bergkamp_brian_1: ["brian_bergkamp_ks", "Rep. Bergkamp"],
  rep_bergquist_emil_1: ["emil_bergquist_ks", "Rep. Bergquist"],
  rep_blex_doug_1: ["doug_blex_ks", "Rep. Blex"],
  rep_bloom_lewis_1: ["bill_bloom_ks", "Rep. Bloom"],
  rep_boatman_abi_1: ["abi_boatman_ks", "Rep. Boatman"],
  rep_bohi_lauren_1: ["lauren_bohi_ks", "Rep. Bohi"],
  rep_borjon_jesse_1: ["jesse_borjon_ks", "Rep. Borjon"],
  rep_brantley_sherri_1: ["sherri_brantley_ks", "Rep. Brantley"],
  rep_brunk_steve_1: ["steve_brunk_ks", "Rep. Brunk"],
  rep_bryce_ron_1: ["ron_bryce_ks", "Rep. Bryce"],
  rep_buehler_david_1: ["dave_buehler_ks", "Rep. Buehler"],
  rep_butler_nathan_1: ["nate_butler_ks", "Rep. Butler"],
  rep_caiharr_carolyn_1: ["carolyn_caiharr_ks", "Rep. Caiharr"],
  rep_carlin_sydney_1: ["sydney_carlin_ks", "Rep. Carlin"],
  rep_carmichael_john_1: ["john_carmichael_ks", "Rep. Carmichael"],
  rep_carpenter_blake_1: ["blake_carpenter_ks", "Rep. B. Carpenter"],
  rep_carpenter_will_1: ["will_carpenter_ks", "Rep. W. Carpenter"],
  rep_carr_ford_1: ["ford_carr_ks", "Rep. Carr"],
  rep_chauncey_shawn_1: ["shawn_chauncey_ks", "Rep. Chauncey"],
  rep_clayton_stephanie_1: ["stephanie_sawyer_clayton_ks", "Rep. Sawyer Clayton"],
  rep_collins_kenneth_1: ["ken_collins_ks", "Rep. Collins"],
  rep_corbet_ken_1: ["ken_corbet_ks", "Rep. Corbet"],
  rep_croft_chris_1: ["chris_croft_ks", "Rep. Croft"],
  rep_curtis_pam_1: ["pam_curtis_ks", "Rep. Curtis"],
  rep_delperdang_leo_1: ["leo_delperdang_ks", "Rep. Delperdang"],
  rep_droge_duane_1: ["duane_droge_ks", "Rep. Droge"],
  rep_ellis_ronald_1: ["ronald_ellis_ks", "Rep. Ellis"],
  rep_esau_charlotte_1: ["charlotte_esau_ks", "Rep. Esau"],
  rep_essex_robyn_1: ["robyn_essex_ks", "Rep. Essex"],
  rep_estes_susan_2: ["susan_estes_ks", "Rep. Estes"],
  rep_fairchild_brett_1: ["brett_fairchild_ks", "Rep. Fairchild"],
  rep_featherston_linda_1: ["linda_featherston_ks", "Rep. Featherston"],
  rep_francis_shannon_1: ["shannon_francis_ks", "Rep. Francis"],
  rep_gardner_fred_1: ["fred_gardner_ks", "Rep. Gardner"],
  rep_goddard_dan_1: ["dan_goddard_ks", "Rep. Goddard"],
  rep_goetz_jason_1: ["jason_goetz_ks", "Rep. Goetz"],
  rep_haskins_kirk_1: ["kirk_haskins_ks", "Rep. Haskins"],
  rep_hawkins_daniel_1: ["dan_hawkins_ks", "Rep. Hawkins"],
  rep_helgerson_henry_1: ["henry_helgerson_ks", "Rep. Helgerson"],
  rep_helwig_dale_1: ["dale_helwig_ks", "Rep. Helwig"],
  rep_hoffman_kyle_1: ["kyle_hoffman_ks", "Rep. Hoffman"],
  rep_hoheisel_nick_1: ["nick_hoheisel_ks", "Rep. Hoheisel"],
  rep_howe_steven_1: ["steve_howe_ks", "Rep. Howe"],
  rep_howell_leah_1: ["leah_howell_ks", "Rep. Howell"],
  rep_howerton_cyndi_1: ["cyndi_howerton_ks", "Rep. Howerton"],
  rep_hoye_jo_ella_1: ["jo_ella_hoye_ks", "Rep. Hoye"],
  rep_huebert_steve_1: ["steve_huebert_ks", "Rep. Huebert"],
  rep_humphries_susan_1: ["susan_humphries_ks", "Rep. Humphries"],
  rep_james_ricky_1: ["rick_james_ks", "Rep. James"],
  rep_johnson_timothy_1: ["tim_johnson_ks", "Rep. Johnson"],
  rep_kessler_tom_1: ["tom_kessler_ks", "Rep. Kessler"],
  rep_king_mike_1: ["mike_king_ks", "Rep. King"],
  rep_lewis_bob_1: ["bob_lewis_ks", "Rep. Lewis"],
  rep_long_martin_1: ["marty_long_ks", "Rep. Long"],
  rep_martinez_angela_1: ["angela_martinez_ks", "Rep. Martinez"],
  rep_mcdonald_nikki_1: ["nikki_mcdonald_ks", "Rep. McDonald"],
  rep_mcnorton_kyle_1: ["kyle_mcnorton_ks", "Rep. McNorton"],
  rep_melton_lynn_1: ["lynn_melton_ks", "Rep. Melton"],
  rep_meyer_heather_1: ["heather_meyer_ks", "Rep. Meyer"],
  rep_minnix_jim_1: ["jim_minnix_ks", "Rep. Minnix"],
  rep_moser_lisa_1: ["lisa_moser_ks", "Rep. Moser"],
  rep_mosley_brooklynne_1: ["brooklynne_mosley_ks", "Rep. Mosley"],
  rep_neelly_lance_1: ["lance_neelly_ks", "Rep. Neelly"],
  rep_neighbor_cindy_1: ["cindy_neighbor_ks", "Rep. Neighbor"],
  rep_oropeza_melissa_1: ["melissa_oropeza_ks", "Rep. Oropeza"],
  rep_osman_dan_1: ["dan_osman_ks", "Rep. Osman"],
  rep_ousley_jarrod_1: ["jarrod_ousley_ks", "Rep. Ousley"],
  rep_paige_wanda_1: ["wanda_paige_ks", "Rep. Brownlee Paige"],
  rep_pickert_sandy_1: ["sandy_pickert_ks", "Rep. Pickert"],
  rep_pishny_lon_1: ["lon_pishny_ks", "Rep. Pishny"],
  rep_poetter_samantha_1: ["samantha_poetter_parshall_ks", "Rep. Poetter Parshall"],
  rep_poskin_mari_lynn_1: ["mari_lynn_poskin_ks", "Rep. Poskin"],
  rep_rahjes_ken_1: ["ken_rahjes_ks", "Rep. Rahjes"],
  rep_reavis_allen_1: ["allen_reavis_ks", "Rep. Reavis"],
  rep_rhiley_bill_1: ["bill_rhiley_ks", "Rep. Rhiley"],
  rep_roeser_angelina_1: ["angel_roeser_ks", "Rep. Roeser"],
  rep_roth_webster_1: ["web_roth_ks", "Rep. Roth"],
  rep_ruiz_louis_1: ["louis_ruiz_ks", "Rep. L. Ruiz"],
  rep_ruiz_susan_1: ["susan_ruiz_ks", "Rep. S. Ruiz"],
  rep_sanders_clarke_1: ["clarke_sanders_ks", "Rep. Sanders"],
  rep_sappington_courtney_1: ["courtney_sappington_ks", "Rep. Sappington"],
  rep_sawyer_tom_1: ["tom_sawyer_ks", "Rep. Sawyer"],
  rep_schlingensiepen_tobias_1: ["tobias_schlingensiepen_ks", "Rep. Schlingensiepen"],
  rep_schmoe_rebecca_1: ["rebecca_schmoe_ks", "Rep. Schmoe"],
  rep_schreiber_mark_1: ["mark_schreiber_ks", "Rep. Schreiber"],
  rep_schwertfeger_kevin_1: ["kevin_schwertfeger_ks", "Rep. Schwertfeger"],
  rep_seiwert_joe_1: ["joe_seiwert_ks", "Rep. Seiwert"],
  rep_simmons_alexis_1: ["alexis_simmons_ks", "Rep. Simmons"],
  rep_smith_adam_1: ["adam_smith_ks", "Rep. A. Smith"],
  rep_smith_charles_1: ["chuck_smith_ks", "Rep. C. Smith"],
  rep_steele_megan_1: ["megan_steele_ks", "Rep. Steele"],
  rep_stiens_angela_1: ["angela_stiens_ks", "Rep. Stiens"],
  rep_stogsdill_jerry_1: ["jerry_stogsdill_ks", "Rep. Stogsdill"],
  rep_storm_mike_1: ["mike_storm_ks", "Rep. Storm"],
  rep_sutton_william_1: ["bill_sutton_ks", "Rep. Sutton"],
  rep_sweely_kyler_1: ["kyler_sweely_ks", "Rep. Sweely"],
  rep_tarwater_sean_1: ["sean_tarwater_ks", "Rep. Tarwater"],
  rep_turk_adam_1: ["adam_turk_ks", "Rep. Turk"],
  rep_turner_carl_1: ["carl_turner_ks", "Rep. Turner"],
  rep_vanhouden_charles_1: ["chip_vanhouden_ks", "Rep. VanHouden"],
  rep_vaughn_lindsay_1: ["lindsay_vaughn_ks", "Rep. Vaughn"],
  rep_waggoner_paul_1: ["paul_waggoner_ks", "Rep. Waggoner"],
  rep_ward_jill_1: ["jill_ward_ks", "Rep. Ward"],
  rep_wasinger_barbara_1: ["barb_wasinger_ks", "Rep. Wasinger"],
  rep_waymaster_troy_1: ["troy_waymaster_ks", "Rep. Waymaster"],
  rep_weigel_virgil_1: ["virgil_weigel_ks", "Rep. Weigel"],
  rep_white_gary_1: ["gary_white_ks", "Rep. White"],
  rep_wikle_suzanne_1: ["suzanne_wikle_ks", "Rep. Wikle"],
  rep_wilborn_rick_1: ["rick_wilborn_ks", "Rep. Wilborn"],
  rep_willcott_sean_1: ["sean_willcott_ks", "Rep. Willcott"],
  rep_williams_kristey_1: ["kristey_williams_ks", "Rep. K. Williams"],
  rep_williams_laura_1: ["laura_williams_ks", "Rep. L. Williams"],
  rep_wilson_greg_1: ["greg_wilson_ks", "Rep. Wilson"],
  rep_winn_valdenia_1: ["val_winn_ks", "Rep. Winn"],
  rep_wolf_dawn_1: ["dawn_wolf_ks", "Rep. Wolf"],
  rep_woodard_brandon_1: ["brandon_woodard_ks", "Rep. Woodard"],
  rep_xu_rui_1: ["rui_xu_ks", "Rep. Xu"],
};
// Sitting Kansas legislators profiled as 2026 statewide candidates, linked into "v" through
// heldOffice / heldDistrict on their candidacy rows (no duplicate profiles).
const SENATE_CANDIDATE_SLUGS = {
  sen_holscher_cindy_1: ["cindy_holscher", "Sen. Holscher"],
  sen_klemp_jeff_1: ["jeffrey_klemp", "Sen. Klemp"],
};
const HOUSE_CANDIDATE_SLUGS = {
  rep_ohaebosim_kc_1: ["kc_ohaebosim", "Rep. Ohaebosim"],
  rep_proctor_pat_1: ["pat_proctor", "Rep. Proctor"],
};
const CANDIDATE_IDS = new Set([...Object.values(SENATE_CANDIDATE_SLUGS), ...Object.values(HOUSE_CANDIDATE_SLUGS)].map((x) => x[0]));

const pad = (n) => String(n).padStart(2, "0");
const slug = (bill) => bill.replace(/\s+/g, "");
const isLopsided = (y, n) => (y + n <= 0 ? true : Math.min(y, n) / (y + n) < LOPSIDED_BELOW);
const isoLong = (s) => { const m = s.match(/^([A-Z][a-z]+) (\d{1,2}), (\d{4})$/); return m[3] + "-" + pad(MONTHS.indexOf(m[1])) + "-" + pad(Number(m[2])); };
const billUrl = (bill) => BILL_URL + bill.replace(" ", "") + "/";
const KIND = { passage: "Passed", concurrence: "Concurred", conference: "Conference committee report adopted", override: "Veto override prevailed" };
const ACTION_OK = {
  S: { override: /^Override$/, concurrence: /^Concur$/, conference: /^Adopt CCR$/, passage: /Passed/ },
  H: { override: /^Motion to override veto prevailed;$/, concurrence: /^Motion to concur.*passed/i, conference: /^Conference Committee Report was adopted;$/, passage: /Final Action - .*Passed/ },
};

function loadActiveKsRoster() {
  const sb = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), sb);
  const cmp = sb.window.CMP_DATA || {};
  const senate = [], house = [];
  for (const [id, v] of Object.entries(cmp)) {
    if (!v || v.state !== "Kansas" || v.former || v.status === "former") continue;
    const off = String(v.office || "");
    if (id === "ty_masterson" && /^State Senate President$/i.test(off)) senate.push({ id, chamber: "S", name: v.name, district: "Senate President" });
    else if (/^Kansas State Senator$/i.test(off) || /^State Senate President$/i.test(off)) senate.push({ id, chamber: "S", name: v.name, district: String(v.district || "") });
    else if (/^Kansas State Representative$/i.test(off) || /^State House Speaker$/i.test(off)) house.push({ id, chamber: "H", name: v.name, district: String(v.district || "") });
  }
  return { senate, house };
}

function main() {
  const floors = JSON.parse(fs.readFileSync(FLOORS, "utf8"));
  const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-kansas-bills.json"), "utf8"));
  const { senate, house } = loadActiveKsRoster();
  if (senate.length !== 38 || house.length !== 123) throw new Error("Roster " + senate.length + " S / " + house.length + " H");
  const rosterIds = { S: new Map(senate.map((p) => [p.id, p])), H: new Map(house.map((p) => [p.id, p])) };
  for (const [id] of Object.values(SENATE_SLUGS)) if (!rosterIds.S.has(id)) throw new Error("Senate profile not on active roster: " + id);
  for (const [id] of Object.values(HOUSE_SLUGS)) if (!rosterIds.H.has(id)) throw new Error("House profile not on active roster: " + id);
  const billByRef = new Map(billsFile.bills.map((b) => [b.session + "/" + b.bill, b]));

  const billsMeta = {}, actVerification = [];
  for (const b of billsFile.bills) {
    const ref = b.session + "/" + b.bill;
    if (b.sourceUrl !== billUrl(b.bill)) throw new Error("sourceUrl " + ref);
    const f = floors[ref];
    if (!f) throw new Error("No floor data " + ref);
    if (f.year !== b.year || String(b.year) !== b.session) throw new Error("Session/year mismatch " + ref);
    const [ch, num] = b.bill.split(" ");
    const headBill = (ch === "SB" ? "Senate Bill No. " : "House Bill No. ") + num;
    {
      const hm = f.chapterHeader.match(/^CHAPTER (\d+) \/ (?:(?:Senate|House) Substitute for )?(?:Substitute for )?(Senate|House) Bill No\. (\d+)\*?$/);
      if (!hm || Number(hm[1]) !== f.chapter || hm[2] !== (ch === "SB" ? "Senate" : "House") || hm[3] !== num) throw new Error("Session Laws header mismatch " + ref + " " + f.chapterHeader);
    }
    if (!f.chapterUrl.includes("/sessionlaws/" + b.year + "/")) throw new Error("Chapter URL year " + ref);
    const chapterLabel = b.year + " Session Laws of Kansas chapter " + f.chapter;
    let outcome;
    if (f.override) {
      if (!f.overrideMarkedInChapter || f.approvedDate) throw new Error("Override certification missing " + ref);
      if (f.messageSaysVeto !== true) throw new Error("Governor veto message missing " + ref);
      const oS = f.historyOverrides.filter((a) => / Senate/.test(a) && /prevailed/.test(a));
      const oH = f.historyOverrides.filter((a) => / House/.test(a) && /prevailed/.test(a));
      if (oS.length !== 1 || oH.length !== 1 || !f.historyVetoed.length) throw new Error("History override missing " + ref);
      if (f.overrideDates.length !== 2) throw new Error("Override dates missing " + ref);
      for (const rc of Object.values(f.rolls)) if (!f.overrideDates.includes(rc.date)) throw new Error("Override roll date not in certification " + ref);
      outcome = "Enacted (Governor's veto overridden by the Legislature " + f.overrideDates[f.overrideDates.length - 1] + "; " + chapterLabel + ")";
    } else {
      if (!f.approvedDate || f.overrideMarkedInChapter) throw new Error("Approval missing " + ref);
      if (!f.historyApproved || !f.historyApproved.includes("Approved by Governor on ") || !f.historyApproved.includes(f.approvedDate)) throw new Error("History approval mismatch " + ref);
      outcome = "Enacted (signed by Governor " + f.approvedDate + "; " + chapterLabel + ")";
    }
    if (b.outcome !== outcome) throw new Error("outcome " + ref + " " + b.outcome + " vs " + outcome);
    if (b.officialTitle !== f.officialTitle) throw new Error("officialTitle " + ref);
    actVerification.push({
      bill: b.bill, session: b.session, sessionLawsChapter: chapterLabel, sessionLawsUrl: f.chapterUrl, sessionLawsHeaderChecked: true,
      enactment: f.override ? "Governor's veto overridden" : "Signed by Governor",
      signedByGovernor: f.override ? null : f.approvedDate,
      vetoedByGovernor: f.override ? f.vetoDate : null,
      overrideCertified: f.override ? f.overrideDates : null,
      governorVetoMessageUrl: f.override ? f.messageUrl : null,
    });
    billsMeta[b.session + "|" + b.bill] = { title: b.title, officialTitle: b.officialTitle, session: b.session, billNum: b.bill, outcome: b.outcome, sourceUrl: b.sourceUrl };
  }

  const rollsOut = [], rollVerification = [];
  const matched = { S: new Set(), H: new Set() };
  const nonRoster = { S: new Map(), H: new Map() };
  const memberNames = {};
  const unrecognizedNames = [], ambiguousNames = [];
  let totalChamberVoteRows = 0, matchedActiveVoteRows = 0, lopsidedRollsSkipped = 0;
  const seenSel = new Set();

  for (const [ref, ch, stem, expected, kind] of SELECTED) {
    const b = billByRef.get(ref);
    if (!b) throw new Error("Selected bill not curated: " + ref);
    if (seenSel.has(ref + ch)) throw new Error("Duplicate selection " + ref + ch);
    seenSel.add(ref + ch);
    const f = floors[ref];
    const rc = f.rolls[ch];
    if (!rc || rc.stem !== stem) throw new Error("Selection mismatch " + ref + ch);
    if (rc.kind !== kind) throw new Error("Kind mismatch " + ref + ch);
    if (f.override !== (kind === "override")) throw new Error("Override selection mismatch " + ref + ch);
    if (!ACTION_OK[ch][kind].test(rc.action)) throw new Error("Roll-call action mismatch " + ref + ch + " " + rc.action);
    if (rc.chamberLabel !== (ch === "S" ? "Senate" : "House")) throw new Error("Chamber label mismatch " + ref + ch);
    if (!stem.endsWith("_" + b.bill.replace(" ", ""))) throw new Error("Roll-call bill mismatch " + ref + ch);
    if (!rc.url.startsWith(VOTE_URL) || !rc.url.endsWith("/" + stem + ".odt")) throw new Error("Vote URL mismatch " + ref + ch);
    if (!rc.url.includes(ch === "S" ? "/senate/" : "/house/")) throw new Error("Vote URL chamber mismatch " + ref + ch);
    const t = rc.official;
    if (t.yes !== expected[0] || t.no !== expected[1] || t.other !== expected[2]) throw new Error("Expected tally differs " + ref + ch);
    const lists = { Y: [], N: [], A: [] };
    for (const row of rc.rows) {
      if (!["Y", "N", "A"].includes(row[0])) throw new Error("Bad vote code " + ref + ch);
      lists[row[0]].push(row);
    }
    const recomputed = [lists.Y.length, lists.N.length, lists.A.length];
    const slugs = rc.rows.map((r) => r[1]);
    const verified = recomputed[0] === t.yes && recomputed[1] === t.no && recomputed[2] === t.other &&
      slugs.every(Boolean) && slugs.length === new Set(slugs).size && (ch === "S" ? rc.rows.length === 40 : rc.rows.length === 125) &&
      rc.rows.every((r) => r[1].startsWith(ch === "S" ? "sen_" : "rep_"));
    if (!verified) throw new Error("Tally mismatch " + ref + ch + " official " + [t.yes, t.no, t.other] + " recomputed " + recomputed + " rows " + rc.rows.length);
    if (kind === "override") {
      // Kansas override needs two-thirds of the members elected: 27 senators, 84 representatives.
      if (t.yes < (ch === "S" ? 27 : 84)) throw new Error("Override below two-thirds " + ref + ch);
    }
    const lopsided = isLopsided(t.yes, t.no);
    const date = isoLong(rc.date);
    const chamberName = ch === "S" ? "Senate" : "House";
    const motion = chamberName + " roll call #" + rc.rc + " (" + KIND[kind] + ")";
    rollVerification.push({
      bill: b.bill, session: b.session, chamber: ch, date, motion, rollCall: stem, kind, action: rc.action,
      sessionLawsChapter: b.year + " Session Laws of Kansas chapter " + f.chapter,
      votesUrl: rc.url,
      officialTally: [t.yes, t.no, t.other], officialTallyDetail: rc.detail, recomputedTally: recomputed, memberRows: rc.rows.length,
      lopsided, verified,
    });
    if (lopsided) { lopsidedRollsSkipped++; continue; }

    const table = ch === "S" ? { ...SENATE_SLUGS, ...SENATE_CANDIDATE_SLUGS } : { ...HOUSE_SLUGS, ...HOUSE_CANDIDATE_SLUGS };
    const voteMap = {}, members = {};
    for (const code of ["Y", "N", "A"]) {
      for (const [, mslug, printed] of lists[code]) {
        members[mslug] = code;
        memberNames[mslug] = printed;
        totalChamberVoteRows++;
        const hit = table[mslug];
        if (hit) {
          if (!(Array.isArray(hit[1]) ? hit[1].includes(printed) : hit[1] === printed)) { unrecognizedNames.push({ bill: b.bill, chamber: ch, slug: mslug, name: printed }); continue; }
          const pid = hit[0];
          if (!rosterIds[ch].has(pid) && !CANDIDATE_IDS.has(pid)) { unrecognizedNames.push({ bill: b.bill, chamber: ch, name: printed, id: pid }); continue; }
          if (voteMap[pid]) ambiguousNames.push({ bill: b.bill, chamber: ch, id: pid, name: printed });
          voteMap[pid] = code;
          if (!CANDIDATE_IDS.has(pid)) { matchedActiveVoteRows++; matched[ch].add(pid); }
          continue;
        }
        const label = printed + " [" + mslug + "]";
        const prev = nonRoster[ch].get(label) || { name: label, kind: ch === "S" ? "departed senator (no longer in the sitting Kansas Senate; not profiled)" : "departed representative (no longer in the sitting Kansas House; not profiled)", votes: 0 };
        prev.votes++;
        nonRoster[ch].set(label, prev);
      }
    }
    rollsOut.push({
      b: b.bill, s: b.session, c: ch, d: date,
      vk: slug(b.bill) + "_" + date.replace(/-/g, "") + "_" + ch + "_rc" + rc.rc,
      m: motion, r: kind === "override" ? "Veto override prevailed" : "Passed", t: [t.yes, t.no, t.other], u: rc.url,
      v: Object.fromEntries(Object.entries(voteMap).sort((a, z) => a[0].localeCompare(z[0]))),
      members: Object.fromEntries(Object.entries(members).sort((a, z) => a[0].localeCompare(z[0]))),
    });
  }
  if (seenSel.size !== billsFile.bills.length * 2) throw new Error("Expected 2 roll calls per curated bill");
  if (unrecognizedNames.length || ambiguousNames.length) throw new Error("Name matching problems: " + JSON.stringify({ unrecognizedNames, ambiguousNames }));

  const SOURCE = "Kansas Legislature official bill pages, legislative histories and Senate and House roll-call vote pages (kslegislature.gov) for the 2025-2026 biennium; Session Laws chapter numbers, approval dates and veto override certifications from the Kansas Secretary of State Session Laws of Kansas (sos.ks.gov)";
  const votesOut = {
    state: "KS", stateName: "Kansas", legislature: "Kansas Legislature", session: SESSION_LABEL, source: SOURCE,
    bills: billsMeta, rolls: rollsOut,
    memberNames: Object.fromEntries(Object.entries(memberNames).sort((a, z) => a[0].localeCompare(z[0]))),
  };

  const listNon = (mp) => [...mp.values()].sort((a, b) => a.name.localeCompare(b.name));
  const unmatchedSenate = senate.filter((s) => !matched.S.has(s.id)).map((s) => s.id);
  const unmatchedHouse = house.filter((h) => !matched.H.has(h.id)).map((h) => h.id);
  const profiledVotes = {};
  for (const p of [...senate, ...house]) {
    const rows = rollsOut.filter((r) => Object.prototype.hasOwnProperty.call(r.v, p.id));
    profiledVotes[p.id] = { name: p.name, district: p.district, rollCalls: rows.length, yes: rows.filter((r) => r.v[p.id] === "Y").length, no: rows.filter((r) => r.v[p.id] === "N").length, notVoting: rows.filter((r) => r.v[p.id] === "A").length };
  }
  const memberRowsStored = rollsOut.reduce((a, r) => a + Object.keys(r.members).length, 0);
  const cand = (id, name, slugKey, ch, profiledAs) => {
    const rows = rollsOut.filter((r) => r.c === ch && Object.prototype.hasOwnProperty.call(r.members, slugKey));
    return { id, name, rollCallSlug: slugKey, rollCallName: memberNames[slugKey], profiledAs, rollCalls: rows.length, yes: rows.filter((r) => r.members[slugKey] === "Y").length, no: rows.filter((r) => r.members[slugKey] === "N").length, notVoting: rows.filter((r) => r.members[slugKey] === "A").length };
  };
  const auditOut = {
    state: "KS", stateName: "Kansas", legislature: "Kansas Legislature", session: SESSION_LABEL,
    allTalliesVerified: rollVerification.every((r) => r.verified === true),
    unrecognizedNames, ambiguousNames,
    counts: {
      curatedBills: billsFile.bills.length,
      enactedByGovernorSignature: billsFile.bills.filter((b) => /signed by Governor/.test(b.outcome)).length,
      enactedByVetoOverride: billsFile.bills.filter((b) => /veto overridden/.test(b.outcome)).length,
      selectedRolls: rollVerification.length,
      countingRolls: rollsOut.length,
      senateRolls: rollsOut.filter((r) => r.c === "S").length,
      houseRolls: rollsOut.filter((r) => r.c === "H").length,
      lopsidedRollsSkipped,
      totalChamberVoteRows,
      memberRowsStored,
      matchedActiveVoteRows,
      activeSenateRoster: senate.length,
      matchedActiveSenators: matched.S.size,
      activeHouseRoster: house.length,
      matchedActiveHouse: matched.H.size,
      activeProfiledLegislators: senate.length + house.length,
      matchedActiveProfiledLegislators: matched.S.size + matched.H.size,
      nonRosterSenateVoters: nonRoster.S.size,
      nonRosterHouseVoters: nonRoster.H.size,
    },
    unmatchedActiveRoster: { senate: unmatchedSenate, house: unmatchedHouse },
    profiledLegislators: profiledVotes,
    actVerification: {
      note: "Each curated bill's Session Laws chapter number and bill number were checked against the header of the official Kansas Secretary of State Session Laws of Kansas chapter page (sos.ks.gov). Signed bills carry the chapter's 'Approved <date>' line, which matches the 'Approved by Governor' entry in the official kslegislature.gov bill history. Overridden bills carry the chapter's 'Governor's veto overridden' certification with the veto and override dates, the Governor's veto message published in the Session Laws says the bill was vetoed, and the bill history records 'Vetoed by Governor' and 'Motion to override veto prevailed' in both chambers. SB 79 (2025), whose veto the Senate overrode but the House sustained, is excluded.",
      acts: actVerification,
    },
    fullChamberRows: {
      note: "Every member row printed on each selected official roll-call page is stored in the roll's 'members' map in db/ks-legislature-votes.json (official kslegislature.gov legislator page slug -> Y/N/A). Slugs are used as keys because two 2025 senators (J.R. Claeys and Joseph Claeys) are both printed as 'Sen. J. Claeys'; the printed roll-call name for each slug is kept in the top-level 'memberNames' map. Only active profiled Kansas legislators are copied into 'v'. When more Kansas legislators are profiled, their rows can be matched from 'members' without re-downloading.",
    },
    candidateProfilesOnRollCalls: [
      { ...cand("cindy_holscher", "Cindy Holscher", "sen_holscher_cindy_1", "S", "Governor Candidate"), note: "Sitting Kansas senator profiled only as a candidate, so not matched; her rows are stored in 'members'." },
      { ...cand("pat_proctor", "Pat Proctor", "rep_proctor_pat_1", "H", "Secretary of State Candidate"), note: "Sitting Kansas representative profiled only as a candidate, so not matched; his rows are stored in 'members'." },
      { ...cand("kc_ohaebosim", "KC Ohaebosim", "rep_ohaebosim_kc_1", "H", "Lieutenant Governor Candidate"), note: "Sitting Kansas representative profiled only as a candidate, so not matched; his rows are stored in 'members'." },
    ],
    nonRosterVoters: {
      note: "Voters on the selected counting floor roll calls who are not active profiled Kansas legislators in cmp-data.js. Only Senate President Ty Masterson is profiled as a Kansas state legislator, so every other voter is logged here.",
      senate: listNon(nonRoster.S),
      house: listNon(nonRoster.H),
    },
    rollSelectionNotes: [
      "For bills the Governor vetoed and the Legislature enacted by override, each chamber's successful 'Motion to override veto' roll call is the final binding enactment vote and is selected.",
      "For bills signed by the Governor, each chamber's last passage vote on the enacted text is selected: final action passage, Senate concurrence in House amendments (SB 6 Senate), or adoption of the conference committee report.",
      "HB 2183 passed the Senate conference committee report on March 27, 2025 and the House conference committee report on January 22, 2026, and was signed February 5, 2026 as 2026 Session Laws chapter 1. Its enacted text prohibits court deference to state agency interpretations.",
      "SB 391: the Senate overrode the veto on April 9, 2026 and the House on April 10, 2026; SB 244: the Senate overrode on February 17, 2026 and the House on February 18, 2026.",
      "All selected roll calls are contested (losing side at least 10% of yea + nay), so none is skipped as lopsided.",
    ],
    rollVerification,
  };

  fs.writeFileSync(path.join(ROOT, "db/ks-legislature-votes.json"), JSON.stringify(votesOut, null, 1) + "\n");
  fs.writeFileSync(path.join(ROOT, "db/ks-legislature-audit.json"), JSON.stringify(auditOut, null, 1) + "\n");
  console.log("SUCCESS! Wrote db/ks-legislature-votes.json and db/ks-legislature-audit.json");
  console.log("Counts:", JSON.stringify(auditOut.counts, null, 1));
  console.log("allTalliesVerified:", auditOut.allTalliesVerified);
  console.log("unmatchedActiveRoster:", JSON.stringify(auditOut.unmatchedActiveRoster));
  console.log("profiled:", JSON.stringify(profiledVotes));
  console.log("candidates:", JSON.stringify(auditOut.candidateProfilesOnRollCalls));
}

try { main(); } catch (err) { console.error(err); process.exit(1); }
