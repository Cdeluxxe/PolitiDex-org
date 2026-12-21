#!/usr/bin/env node
// Build db/ia-legislature-votes.json and db/ia-legislature-audit.json from the
// official Iowa Legislature bill history pages
// (https://www.legis.iowa.gov/legislation/billTracking/billHistory?billName=...&ga=91)
// and the official Senate and House floor roll-call vote PDFs
// (https://www.legis.iowa.gov/legislation/findLegislation/floorVotes?action=result&calendarItemID=...),
// already downloaded and parsed under /workspace/ia-state-work/ (floors.json).
// Acts chapter numbers are confirmed from the official Iowa Acts chapter PDFs
// (/docs/publications/iactc/91.1/ and /91.2/), and approval from the Governor's
// approval letters (/docs/publications/LGE/91/Attachments/). Nothing is fetched live.
//
// Verification guarantees:
// - Every curated bill in db/vr-iowa-bills.json is an enacted 91st General
//   Assembly Act (2025 Regular Session or 2026 Regular Session); its Acts
//   chapter number and bill number match the official Iowa Acts chapter list
//   and the chapter PDF header, the bill history status is "Signed by
//   Governor", the signing date in its outcome matches the history and the
//   "Approved" line of the Acts chapter PDF, the Governor's letter says the
//   bill is approved and has no veto language, and its sourceUrl is the
//   official legis.iowa.gov bill history page.
// - For each curated bill, one final binding floor roll call per chamber is
//   selected: the chamber's last "Passed" roll call in the bill history
//   (passage, passage after concurring in the other chamber's amendment, or
//   passage of a conference committee report). The official Ayes/Yeas, Nays and
//   not-voting totals printed on each roll-call PDF are recomputed
//   member-by-member from the named voter lists and asserted to match
//   identically, and to match the floor-vote listing tally (allTalliesVerified).
// - Every voter is matched deterministically by chamber + official roll-call
//   name. Since the Dec 2026 full roster import, cmp-data.js profiles every
//   sitting member of the 91st General Assembly (49 senators + 99 representatives;
//   SD 11 and HD 38 vacant), including House Speaker Pat Grassley (pat_grassley,
//   office "State House Speaker") and three sitting legislators profiled as
//   federal candidates and linked by heldOffice / heldDistrict. Voters who left
//   during the session are logged as departed members; every named member row
//   is also stored in each roll's "members" map.
// - Lopsided roll calls (losing side under 10% of yes + no) would be verified
//   and logged but not written as counting rolls.
//
// Usage: node scripts/ia-legislature-votes-build.mjs [path/to/floors.json]

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const FLOORS = process.argv[2] || process.env.IA_FLOORS_JSON || "/workspace/ia-state-work/floors.json";

const BILL_URL = "https://www.legis.iowa.gov/legislation/billTracking/billHistory?billName=";
const VOTE_URL = "https://www.legis.iowa.gov/legislation/findLegislation/floorVotes?action=result&calendarItemID=";
const LOPSIDED_BELOW = 0.1;
const SESSION_LABEL = "91st General Assembly (2025 Regular Session and 2026 Regular Session)";
const MONTHS = ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// One final binding floor roll call per bill per chamber:
// [session/bill, chamber, calendarItemID, expected [yes, no, other], kind]
const SELECTED = [
  ["2025R/SF 418", "S", 13896, [33, 15, 2], "passage"],
  ["2025R/SF 418", "H", 18125, [60, 36, 4], "passage"],
  ["2025R/HF 856", "H", 19121, [59, 32, 9], "concurrence"],
  ["2025R/HF 856", "S", 14620, [34, 16, 0], "passage"],
  ["2025R/HF 785", "H", 18651, [60, 36, 4], "passage"],
  ["2025R/HF 785", "S", 14244, [32, 15, 3], "passage"],
  ["2025R/HF 924", "H", 18577, [79, 18, 3], "passage"],
  ["2025R/HF 924", "S", 14183, [33, 14, 3], "passage"],
  ["2025R/HF 954", "H", 18580, [65, 31, 4], "passage"],
  ["2025R/HF 954", "S", 14176, [32, 15, 3], "passage"],
  ["2025R/SF 615", "S", 14741, [33, 13, 4], "concurrence"],
  ["2025R/SF 615", "H", 19200, [56, 30, 14], "concurrence"],
  ["2025R/HF 767", "H", 18701, [60, 32, 8], "passage"],
  ["2025R/HF 767", "S", 14810, [31, 14, 5], "passage"],
  ["2025R/SF 167", "S", 14171, [32, 15, 3], "concurrence"],
  ["2025R/SF 167", "H", 18731, [60, 36, 4], "concurrence"],
  ["2025R/HF 299", "H", 18165, [58, 30, 12], "passage"],
  ["2025R/HF 299", "S", 14572, [32, 16, 2], "passage"],
  ["2025R/HF 865", "H", 18393, [64, 33, 3], "passage"],
  ["2025R/HF 865", "S", 14575, [32, 16, 2], "passage"],
  ["2026R/SF 2201", "S", 14923, [27, 20, 3], "concurrence"],
  ["2026R/SF 2201", "H", 19837, [58, 35, 7], "passage"],
  ["2026R/HF 2788", "H", 21399, [58, 29, 13], "passage"],
  ["2026R/HF 2788", "S", 16017, [30, 11, 9], "passage"],
  ["2026R/SF 2218", "S", 15778, [37, 10, 3], "conference"],
  ["2026R/SF 2218", "H", 21311, [71, 20, 9], "conference"],
  ["2026R/SF 472", "S", 13924, [32, 15, 3], "passage"],
  ["2026R/SF 472", "H", 21290, [56, 34, 10], "passage"],
  ["2026R/HF 2711", "H", 20307, [64, 29, 7], "passage"],
  ["2026R/HF 2711", "S", 15824, [31, 15, 4], "passage"],
  ["2026R/SF 304", "S", 14177, [33, 14, 3], "passage"],
  ["2026R/SF 304", "H", 20974, [63, 29, 8], "passage"],
  ["2026R/HF 2754", "H", 21053, [53, 34, 13], "passage"],
  ["2026R/HF 2754", "S", 15737, [29, 17, 4], "passage"],
  ["2026R/HF 2329", "H", 20546, [62, 29, 9], "passage"],
  ["2026R/HF 2329", "S", 15456, [34, 11, 5], "passage"],
  ["2026R/HF 2527", "H", 19986, [66, 24, 10], "passage"],
  ["2026R/HF 2527", "S", 15270, [33, 13, 4], "passage"],
  ["2026R/SF 2422", "S", 15870, [27, 16, 7], "concurrence"],
  ["2026R/SF 2422", "H", 21365, [60, 24, 16], "concurrence"],
];

// Profiled Iowa state legislators: official roll-call name -> profile id.
// Sitting Iowa General Assembly (91st) legislators on the official legis.iowa.gov roster, Dec 2026:
// official roll-call name -> profile id. The three sitting legislators profiled as federal candidates
// (sarah_trone_garriott, josh_turek, lindsay_james) are matched through heldOffice / heldDistrict.
const HOUSE_NAMES = { "Amos Jr.": "jerome_amos_jr_ia", "Andrews": "eddie_andrews_ia", "Baeth": "austin_baeth_ia", "Bagniewski": "sean_bagniewski_ia", "Barker": "brett_barker_ia", "Behn": "chad_behn_ia", "Bergan": "michael_r_bergan_ia", "Blom": "david_l_blom_ia", "Bloomingdale": "jane_bloomingdale_ia", "Boden": "brooke_boden_ia", "Bossman": "jacob_bossman_ia", "Bradley": "steven_p_bradley_ia", "Brown-Powers": "timi_m_brown_powers_ia", "Cisneros": "mark_cisneros_ia", "Collins": "taylor_r_collins_ia", "Cooling": "jeff_cooling_ia", "Croken": "ken_croken_ia", "Determann": "tom_determann_ia", "Dieken": "zach_dieken_ia", "Ehlert": "tracy_a_ehlert_ia", "Fett": "samantha_fett_ia", "Fisher": "dean_fisher_ia", "Gaines": "ruth_ann_gaines_ia", "Gearhart": "jason_gearhart_ia", "Gehlbach": "dan_gehlbach_ia", "Gerhold": "thomas_gerhold_ia", "Gjerde": "eric_j_gjerde_ia", "Golding": "cindy_golding_ia", "Gosa": "daniel_gosa_ia", "Grassley": "pat_grassley", "Gustoff": "bill_gustoff_ia", "Harris": "austin_harris_ia", "Hayes": "helena_hayes_ia", "Henderson": "bob_henderson_ia", "Hermanson": "christian_a_hermanson_ia", "Holt": "steven_c_holt_ia", "Hora": "heather_hora_ia", "Ingels": "chad_ingels_ia", "Jacoby": "david_jacoby_ia", "James": "lindsay_james", "Jeneary": "thomas_m_jeneary_ia", "Johnson, C.": "craig_p_johnson_ia", "Johnson, R.": "rob_johnson_ia", "Jones": "megan_jones_ia", "Judge": "kenan_judge_ia", "Kaufmann": "bobby_kaufmann_ia", "Kniff McCulla": "barb_kniff_mcculla_ia", "Konfrst": "jennifer_konfrst_ia", "Kressig": "bob_kressig_ia", "Kurth": "monica_kurth_ia", "Larson": "wendy_larson_ia", "Latham": "shannon_latham_ia", "Lawler": "judd_lawler_ia", "Levin": "elinor_a_levin_ia", "Lohse": "brian_k_lohse_ia", "Lundgren": "shannon_lundgren_ia", "Madison": "mary_lee_madison_ia", "Matson": "heather_matson_ia", "McBurney": "larry_mcburney_ia", "Meggers": "joshua_meggers_ia", "Meyer, A.": "ann_meyer_ia", "Meyer, B.": "brian_meyer_ia", "Mohr, G.": "gary_m_mohr_ia", "Mommsen": "norlin_g_mommsen_ia", "Moore, T.": "thomas_jay_moore_ia", "Nielsen": "amy_nielsen_ia", "Nordman": "carter_f_nordman_ia", "Olson": "rick_l_olson_ia", "Ramirez": "angel_ramirez_ia", "Rinker": "matthew_rinker_ia", "Scholten": "j_d_scholten_ia", "Shipley": "jeff_shipley_ia", "Sieck": "david_sieck_ia", "Siegrist": "brent_siegrist_ia", "Sitzmann": "travis_m_sitzmann_ia", "Smith": "jennifer_j_smith_ia", "Sorensen": "ray_sorensen_ia", "Srinivas": "megan_l_srinivas_ia", "Stone": "henry_stone_ia", "Thompson, M.": "mark_i_thompson_ia", "Thomson, C.": "charley_thomson_ia", "Turek": "josh_turek", "Vondran": "mike_vondran_ia", "Watkins": "blaine_c_watkins_ia", "Weldon": "ryan_weldon_ia", "Wengryn": "sam_wengryn_ia", "Wessel-Kroeschell": "beth_wessel_kroeschell_ia", "Wheeler": "skyler_wheeler_ia", "Wichtendahl": "aime_wichtendahl_ia", "Wilburn": "ross_wilburn_ia", "Williams": "craig_steven_williams_ia", "Wills, J.": "john_h_wills_ia", "Wilson": "elizabeth_wilson_ia", "Wilz, H.": "hans_c_wilz_ia", "Windschitl": "matt_w_windschitl_ia", "Wood": "devon_wood_ia", "Wulf": "derek_wulf_ia", "Young": "david_e_young_ia", "Zabner": "adam_zabner_ia" };
const SENATE_NAMES = { "Alons": "kevin_alons_ia", "Bennett": "liz_bennett_ia", "Bisignano": "tony_bisignano_ia", "Blake": "matt_blake_ia", "Bousselot": "mike_bousselot_ia", "Campbell": "doug_campbell_ia", "Costello": "mark_costello_ia", "Dawson": "dan_dawson_ia", "Dickey": "adrian_dickey_ia", "Donahue": "molly_donahue_ia", "Dotzler": "william_a_dotzler_jr_ia", "Drey": "catelin_drey_ia", "Driscoll": "dawn_driscoll_ia", "Evans": "lynn_evans_ia", "Green": "jesse_green_ia", "Gruenhagen": "kerry_gruenhagen_ia", "Guth": "dennis_guth_ia", "Hardman": "renee_hardman_ia", "Klimesh": "mike_klimesh_ia", "Knox": "izaah_knox_ia", "Koelker": "carrie_koelker_ia", "Kraayenbrink": "tim_kraayenbrink_ia", "Lofgren": "mark_s_lofgren_ia", "McClintock": "charlie_mcclintock_ia", "Petersen": "janet_petersen_ia", "Pike": "mike_pike_ia", "Quirmbach": "herman_c_quirmbach_ia", "Reichman": "jeff_reichman_ia", "Rowley": "david_d_rowley_ia", "Rozenboom": "ken_rozenboom_ia", "Salmon": "sandy_salmon_ia", "Schultz": "jason_schultz_ia", "Shipley": "tom_shipley_ia", "Sinclair": "amy_sinclair_ia", "Sires": "dave_sires_ia", "Staed": "art_staed_ia", "Sweeney": "annette_sweeney_ia", "Taylor": "jeff_taylor_ia", "Townsend": "thomas_townsend_ia", "Trone Garriott": "sarah_trone_garriott", "Wahls": "zach_wahls_ia", "Warme": "kara_warme_ia", "Webster": "scott_webster_ia", "Weiner": "janice_weiner_ia", "Westrich": "cherielynn_westrich_ia", "Whitver": "jack_whitver_ia", "Winckler": "cindy_winckler_ia", "Zimmer": "mike_zimmer_ia", "Zumbach": "dan_zumbach_ia" };

const pad = (n) => String(n).padStart(2, "0");
const slug = (bill) => bill.replace(/\s+/g, "");
const isLopsided = (y, n) => (y + n <= 0 ? true : Math.min(y, n) / (y + n) < LOPSIDED_BELOW);
const iso = (mdy) => { const [m, d, y] = mdy.split("/").map(Number); return y + "-" + pad(m) + "-" + pad(d); };
const longFromIso = (s) => { const [y, m, d] = s.split("-").map(Number); return MONTHS[m] + " " + d + ", " + y; };
const normLong = (s) => s.replace(/\b0(\d)\b/, "$1");
const billUrl = (bill) => BILL_URL + bill.replace(" ", "%20") + "&ga=91";
const voteUrl = (id, ch) => VOTE_URL + id + "&useFile=true&chamberID=" + ch;
const KIND = { passage: "Passed", concurrence: "Passed on concurrence", conference: "Passed conference committee report" };

function loadActiveIaRoster() {
  const sb = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), sb);
  const cmp = sb.window.CMP_DATA || {};
  const senate = [], house = [];
  for (const [id, v] of Object.entries(cmp)) {
    if (!v || v.state !== "Iowa" || v.former || v.status === "former") continue;
    // A sitting legislator profiled as a candidate for another office names the Iowa seat held today in heldOffice / heldDistrict.
    const off = String(v.heldOffice || v.office || "");
    const district = String((v.heldOffice ? v.heldDistrict : v.district) || "");
    if (/^Iowa State Senator$/i.test(off)) senate.push({ id, chamber: "S", name: v.name, district });
    else if (id === "pat_grassley" && /^State House Speaker$/i.test(off)) house.push({ id, chamber: "H", name: v.name, district: "House Speaker" });
    else if (/^Iowa State Representative$/i.test(off)) house.push({ id, chamber: "H", name: v.name, district });
  }
  return { senate, house };
}

function main() {
  const floors = JSON.parse(fs.readFileSync(FLOORS, "utf8"));
  const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-iowa-bills.json"), "utf8"));
  const { senate, house } = loadActiveIaRoster();
  if (senate.length !== 49 || house.length !== 99) throw new Error("Roster " + senate.length + " S / " + house.length + " H");
  const rosterIds = { S: new Map(senate.map((p) => [p.id, p])), H: new Map(house.map((p) => [p.id, p])) };
  for (const id of Object.values(SENATE_NAMES)) if (!rosterIds.S.has(id)) throw new Error("Senate profile not on active roster: " + id);
  for (const id of Object.values(HOUSE_NAMES)) if (!rosterIds.H.has(id)) throw new Error("House profile not on active roster: " + id);
  const billByRef = new Map(billsFile.bills.map((b) => [b.session + "/" + b.bill, b]));

  const billsMeta = {}, actVerification = [];
  for (const b of billsFile.bills) {
    const ref = b.session + "/" + b.bill;
    if (b.sourceUrl !== billUrl(b.bill)) throw new Error("sourceUrl " + ref);
    const f = floors[b.bill];
    if (!f) throw new Error("No floor data " + ref);
    if (f.year !== b.year || (b.year === 2025) !== (b.session === "2025R")) throw new Error("Session/year mismatch " + ref);
    if (f.chapter !== f.actPdfChapter) throw new Error("Acts chapter mismatch " + ref);
    if (f.actPdfBill !== b.bill.replace(/^([HS])F /, "$1.F. ")) throw new Error("Acts PDF bill mismatch " + ref);
    if (f.status !== "Signed by Governor") throw new Error("Not signed " + ref + " " + f.status);
    const signed = normLong(f.signedHistory[0] || "");
    if (normLong(f.actPdfApproved || "") !== signed) throw new Error("Approval date mismatch " + ref);
    if (!f.govLetterApproved || f.govLetterVetoLanguage) throw new Error("Governor letter not a clean approval " + ref);
    const chapterLabel = b.year + " Iowa Acts chapter " + f.chapter;
    if (b.outcome !== "Enacted (signed by Governor " + signed + "; " + chapterLabel + ")") throw new Error("outcome " + ref + " " + b.outcome);
    actVerification.push({ bill: b.bill, session: b.session, actsChapter: chapterLabel, signedByGovernor: signed, actPdfApproved: f.actPdfApproved, actsChapterPdfHeaderChecked: true, governorLetterApproved: true, itemVeto: null });
    billsMeta[b.session + "|" + b.bill] = { title: b.title, officialTitle: b.officialTitle, session: b.session, billNum: b.bill, outcome: b.outcome, sourceUrl: b.sourceUrl };
  }

  const rollsOut = [], rollVerification = [];
  const matched = { S: new Set(), H: new Set() };
  const nonRoster = { S: new Map(), H: new Map() };
  const unrecognizedNames = [], ambiguousNames = [];
  let totalChamberVoteRows = 0, matchedActiveVoteRows = 0, lopsidedRollsSkipped = 0, vacantSeatRows = 0;
  const seenSel = new Set();

  for (const [ref, ch, id, expected, kind] of SELECTED) {
    const b = billByRef.get(ref);
    if (!b) throw new Error("Selected bill not curated: " + ref);
    if (seenSel.has(ref + ch)) throw new Error("Duplicate selection " + ref + ch);
    seenSel.add(ref + ch);
    const f = floors[b.bill];
    const cands = f.rolls.filter((x) => x.chamber === ch && x.id === id);
    if (cands.length !== 1) throw new Error("Selection not unique " + ref + " " + ch + " " + id);
    const rc = cands[0];
    if (rc.pdfBill !== b.bill) throw new Error("PDF bill mismatch " + ref + ch);
    // The selected roll call must be the chamber's last "Passed" action in the official bill history.
    const chamberName = ch === "S" ? "Senate" : "House";
    const passed = f.historyActions.filter((a) => a.includes("Passed " + chamberName + " ,"));
    const last = passed[passed.length - 1];
    const [lm, ld, ly] = [last.split(" ")[0], Number(last.split(" ")[1].replace(",", "")), Number(last.split(" ")[2])];
    const lastIso = ly + "-" + pad(MONTHS.indexOf(lm)) + "-" + pad(ld);
    const t = rc.official;
    const histTally = last.match(/yeas (\d+), nays (\d+)/);
    if (iso(rc.date) !== lastIso) throw new Error("Selected roll call is not the last passage in history " + ref + ch + " " + rc.date + " vs " + last);
    if (!histTally || Number(histTally[1]) !== t.yes || Number(histTally[2]) !== t.no) throw new Error("History tally differs " + ref + ch);
    if (t.yes !== expected[0] || t.no !== expected[1] || t.other !== expected[2]) throw new Error("Expected tally differs " + ref + ch);
    if (rc.listTally[0] !== t.yes || rc.listTally[1] !== t.no || rc.listTally[2] !== t.other) throw new Error("Floor-vote listing tally differs " + ref + ch);

    const lists = { Y: [], N: [], A: [] };
    for (const [name, code] of rc.rows) lists[code].push(name);
    const recomputed = [lists.Y.length, lists.N.length, lists.A.length];
    const all = [...lists.Y, ...lists.N, ...lists.A];
    const verified = recomputed[0] === t.yes && recomputed[1] === t.no && recomputed[2] === t.other &&
      all.length === new Set(all).size && (ch === "S" ? all.length === 50 : all.length === 100);
    if (!verified) throw new Error("Tally mismatch " + ref + ch + " official " + [t.yes, t.no, t.other] + " recomputed " + recomputed + " rows " + all.length);
    const lopsided = isLopsided(t.yes, t.no);
    const date = iso(rc.date);
    const u = voteUrl(id, ch);
    if (rc.url !== u) throw new Error("Vote URL mismatch " + ref + ch + " " + rc.url);
    const motion = chamberName + " roll call " + rc.seq + " (" + KIND[kind] + ")";
    rollVerification.push({
      bill: b.bill, session: b.session, chamber: ch, date, motion, calendarItemId: id, sequence: rc.seq, kind,
      actsChapter: b.year + " Iowa Acts chapter " + f.chapter,
      votesUrl: u,
      officialTally: [t.yes, t.no, t.other], officialTallyDetail: t.detail, recomputedTally: recomputed, memberRows: all.length,
      vacantSeatRows: all.filter((n) => n === "Open").length,
      lopsided, verified,
    });
    if (lopsided) { lopsidedRollsSkipped++; continue; }

    const table = ch === "S" ? SENATE_NAMES : HOUSE_NAMES;
    const voteMap = {}, members = {};
    for (const code of ["Y", "N", "A"]) {
      for (const name of lists[code]) {
        members[name] = code;
        totalChamberVoteRows++;
        if (name === "Open") { vacantSeatRows++; continue; }
        const pid = table[name];
        if (pid) {
          if (!rosterIds[ch].has(pid)) { unrecognizedNames.push({ bill: b.bill, chamber: ch, name, id: pid }); continue; }
          if (voteMap[pid]) ambiguousNames.push({ bill: b.bill, chamber: ch, id: pid, name });
          voteMap[pid] = code;
          matchedActiveVoteRows++;
          matched[ch].add(pid);
          continue;
        }
        const label = name + (ch === "S" ? " (Senate)" : " (House)");
        const prev = nonRoster[ch].get(label) || { name: label, kind: ch === "S" ? "departed senator (left during the session; not a sitting member)" : "departed representative (left during the session; not a sitting member)", votes: 0 };
        prev.votes++;
        nonRoster[ch].set(label, prev);
      }
    }
    rollsOut.push({
      b: b.bill, s: b.session, c: ch, d: date,
      vk: slug(b.bill) + "_" + date.replace(/-/g, "") + "_" + ch + "_seq" + rc.seq,
      m: motion, r: "Passed", t: [t.yes, t.no, t.other], u,
      v: Object.fromEntries(Object.entries(voteMap).sort((a, z) => a[0].localeCompare(z[0]))),
      members: Object.fromEntries(Object.entries(members).sort((a, z) => a[0].localeCompare(z[0]))),
    });
  }
  if (seenSel.size !== billsFile.bills.length * 2) throw new Error("Expected 2 roll calls per curated bill");
  if (unrecognizedNames.length || ambiguousNames.length) throw new Error("Name matching problems: " + JSON.stringify({ unrecognizedNames, ambiguousNames }));

  const SOURCE = "Iowa General Assembly official bill history pages and Senate and House floor roll-call vote PDFs (legis.iowa.gov) for the 91st General Assembly (2025 Regular Session and 2026 Regular Session); Acts chapter numbers confirmed from the official Iowa Acts chapter PDFs and approval from the Governor's approval letters";
  const votesOut = {
    state: "IA", stateName: "Iowa", legislature: "Iowa General Assembly", session: SESSION_LABEL, source: SOURCE,
    bills: billsMeta, rolls: rollsOut,
  };

  const listNon = (mp) => [...mp.values()].sort((a, b) => a.name.localeCompare(b.name));
  const unmatchedSenate = senate.filter((s) => !matched.S.has(s.id)).map((s) => s.id);
  const unmatchedHouse = house.filter((h) => !matched.H.has(h.id)).map((h) => h.id);
  const profiledVotes = {};
  for (const p of [...senate, ...house]) {
    const rows = rollsOut.filter((r) => Object.prototype.hasOwnProperty.call(r.v, p.id));
    profiledVotes[p.id] = { name: p.name, district: p.district || "House Speaker", rollCalls: rows.length, yes: rows.filter((r) => r.v[p.id] === "Y").length, no: rows.filter((r) => r.v[p.id] === "N").length, notVoting: rows.filter((r) => r.v[p.id] === "A").length };
  }
  const memberRowsStored = rollsOut.reduce((a, r) => a + Object.keys(r.members).length, 0);
  const auditOut = {
    state: "IA", stateName: "Iowa", legislature: "Iowa General Assembly", session: SESSION_LABEL,
    allTalliesVerified: rollVerification.every((r) => r.verified === true),
    unrecognizedNames, ambiguousNames,
    counts: {
      curatedBills: billsFile.bills.length,
      selectedRolls: rollVerification.length,
      countingRolls: rollsOut.length,
      senateRolls: rollsOut.filter((r) => r.c === "S").length,
      houseRolls: rollsOut.filter((r) => r.c === "H").length,
      lopsidedRollsSkipped,
      totalChamberVoteRows,
      memberRowsStored,
      vacantSeatRows,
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
      note: "Each curated bill's Acts chapter number and bill number were checked against the official Iowa Acts chapter list and the header of the official Acts chapter PDF on legis.iowa.gov; the signing date comes from the official bill history ('Signed by Governor') and matches the 'Approved' line of the Acts chapter PDF; each Governor's approval letter says the bill 'is hereby approved' and none contains item-veto or disapproval language. No curated Act was item vetoed. Constitutional amendments (SJR 9, SJR 11) are not Acts and are excluded.",
      acts: actVerification,
    },
    fullChamberRows: {
      note: "Every named member row printed on each selected official roll-call PDF is stored in the roll's 'members' map in db/ia-legislature-votes.json (official roll-call name -> Y/N/A; 'Open' marks a vacant House seat printed as absent or not voting). Only active profiled Iowa legislators are copied into 'v'. When more Iowa legislators are profiled, their rows can be matched from 'members' by chamber and official roll-call name without re-downloading.",
    },
    candidateProfilesOnRollCalls: [
      { id: "sarah_trone_garriott", name: "Sarah Trone Garriott", rollCallName: "Trone Garriott (Senate)", profiledAs: "U.S. House Candidate (IA-3)", heldOffice: "Iowa State Senator", heldDistrict: "SD 14", linkedInV: true, note: "Sitting Iowa SD 14 senator who appears on all 20 selected Senate roll calls; linked Dec 2026 through heldOffice / heldDistrict, so matched into v." },
      { id: "josh_turek", name: "Josh Turek", rollCallName: "Turek (House)", profiledAs: "U.S. Senate Candidate", heldOffice: "Iowa State Representative", heldDistrict: "HD 20", linkedInV: true, note: "Sitting Iowa HD 20 representative who appears on all 20 selected House roll calls; linked Dec 2026 through heldOffice / heldDistrict, so matched into v." },
      { id: "lindsay_james", name: "Lindsay James", rollCallName: "James (House)", profiledAs: "U.S. House Candidate (IA-2)", heldOffice: "Iowa State Representative", heldDistrict: "HD 71", linkedInV: true, note: "Sitting Iowa HD 71 representative who appears on all 20 selected House roll calls; linked Dec 2026 through heldOffice / heldDistrict, so matched into v." },
    ],
    nonRosterVoters: {
      note: "Voters on the selected counting floor roll calls who are not active profiled Iowa legislators in cmp-data.js. Every sitting Iowa legislator is profiled (or linked as a federal-candidate profile), so the voters logged here are members who left during the 2025-2026 session (Senators Celsi, De Witt and Garrett; Representatives Dunwell, Scheetz and Sexton). 'Open (House)' is a vacant House seat, not a voter.",
      senate: listNon(nonRoster.S),
      house: listNon(nonRoster.H),
    },
    rollSelectionNotes: [
      "Each chamber's final binding floor roll call is selected: the chamber's last 'Passed' action in the official bill history (original passage, passage after concurring in the other chamber's amendment, or passage of a conference committee report). Amendment votes are not listed on the floor-vote pages used and are never selected.",
      "HF 856 House: the May 13, 2025 passage after the House concurred in Senate amendment H-1298 (59-32) is used rather than the March 18, 2025 passage (61-37).",
      "SF 615: the May 13, 2025 Senate passage after concurrence (33-13) and the May 14, 2025 House passage after concurrence (56-30) are used.",
      "SF 167: the April 7, 2025 Senate passage after concurrence (32-15) and the April 8, 2025 House passage after concurrence (60-36) are used.",
      "SF 2201 Senate: the February 23, 2026 passage after concurrence (27-20) is used rather than the February 10, 2026 passage (28-20).",
      "SF 2422: the April 30, 2026 Senate passage after concurrence (27-16) and House passage after concurrence (60-24) are used.",
      "SF 2218: both chambers passed the conference committee report (Senate April 28, 2026, 37-10; House April 29, 2026, 71-20) after the Senate refused to concur in the House amendment; those votes are used.",
      "SF 472 Senate (March 10, 2025) and SF 304 Senate (April 7, 2025) passed the Senate in the 2025 session and the House in 2026; both were enacted as 2026 Iowa Acts.",
      "All 40 selected roll calls are contested (losing side at least 10% of yes + no), so none is skipped as lopsided.",
    ],
    rollVerification,
  };

  fs.writeFileSync(path.join(ROOT, "db/ia-legislature-votes.json"), JSON.stringify(votesOut, null, 1) + "\n");
  fs.writeFileSync(path.join(ROOT, "db/ia-legislature-audit.json"), JSON.stringify(auditOut, null, 1) + "\n");
  console.log("SUCCESS! Wrote db/ia-legislature-votes.json and db/ia-legislature-audit.json");
  console.log("Counts:", JSON.stringify(auditOut.counts, null, 1));
  console.log("allTalliesVerified:", auditOut.allTalliesVerified);
  console.log("unmatchedActiveRoster:", JSON.stringify(auditOut.unmatchedActiveRoster));
  console.log("profiled:", JSON.stringify(profiledVotes));
}

try { main(); } catch (err) { console.error(err); process.exit(1); }
