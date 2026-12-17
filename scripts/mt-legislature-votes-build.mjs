#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// mt-legislature-votes-build — Montana floor roll calls for the mapped bills only
// ─────────────────────────────────────────────────────────────────────────────
// Reads the official floor vote records for each bill in db/vr-montana-bills.json
// from the Montana Legislature's own API
// (api.legmt.gov/bills/v1/votes/findByBillId?billId=<id>), keeps that bill's
// recorded 3rd-reading floor votes on passage, and writes
// db/mt-legislature-votes.json: date, stage and motion, yes-no-other tally, and
// each legislator matched by the Legislature's own legislator id to one
// PolitiDex profile. Committee votes, 2nd-reading votes, amendment votes,
// "Do Not Concur" votes and procedural motions (cloture, re-refer, reconsider)
// are never kept.
//
// KEPT STAGES (billStatus.billStatusCode.name):
//   "(H) 3rd Reading", "(S) 3rd Reading",
//   "(H) 3rd Reading Senate Amendments", "(S) 3rd Reading House Amendments",
//   "(H|S) 3rd Reading Conference Committee Report",
//   "(H|S) 3rd Reading Free Conference Committee Report".
// A kept vote's motion must be empty, "Do Pass", "Do Pass As Amended",
// "Do Concur", "Do Concur As Amended" or "Do Adopt", so a yes vote always means
// yes on passage.
//
// CHECKS. The API lists each member's vote but no separate tally, so the build
// stops if a record lists a legislator id twice, lists a chamber size other than
// 100 (House) or 50 (Senate), or carries a vote word other than YES, NO, ABSENT
// or EXCUSED. It also cross-checks every kept vote against the Open States
// record of the same roll call (same bill, chamber, yes and no counts, date
// within one day) from the December 2026 Open States dump extract.
//
// MATCHING. MT_LEGISLATOR_IDS maps each Montana Legislature legislator id to one
// sitting profile, reviewed by hand against the official 2025 session member
// list and cmp-data.js. Four members who left the House during 2025 (Bill
// Mercer, Ed Stafman, Marta Bertoglio, Ron Marshall) have no profile and are
// listed as unmatched, never guessed.
//
//   node scripts/mt-legislature-votes-build.mjs fetch   # polite fetch into .cache/mt-legislature/
//   node scripts/mt-legislature-votes-build.mjs build   # cache -> db/mt-legislature-votes.json
//
// No database, no Blobs. Display and State record input only.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = path.join(ROOT, ".cache/mt-legislature");
const OUT = path.join(ROOT, "db/mt-legislature-votes.json");
const BILLS = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-montana-bills.json"), "utf8"));

// Montana Legislature bill id and draft (LC) number for each mapped bill, 2025 session (API session id 2).
export const MT_BILLS = {
  "HB 809": { id: 2324, lc: "LC2325", outcome: "Became law." },
  "HB 801": { id: 2906, lc: "LC2939", outcome: "Became law." },
  "HB 388": { id: 2050, lc: "LC2052", outcome: "Became law." },
  "HB 682": { id: 898, lc: "LC0898", outcome: "Became law." },
  "SB 437": { id: 5179, lc: "LC4192", outcome: "Became law." },
  "HB 121": { id: 2127, lc: "LC2129", outcome: "Became law." },
  "HB 471": { id: 1271, lc: "LC1273", outcome: "Became law." },
  "SB 276": { id: 175, lc: "LC0181", outcome: "Became law." },
  "HB 719": { id: 2642, lc: "LC2654", outcome: "Became law." },
  "HB 413": { id: 1459, lc: "LC1459", outcome: "Became law." },
  "HB 818": { id: 3783, lc: "LC3896", outcome: "Became law." },
  "HB 337": { id: 1714, lc: "LC1716", outcome: "Became law." },
  "HB 220": { id: 2034, lc: "LC2036", outcome: "Did not pass." },
  "HB 687": { id: 3364, lc: "LC3436", outcome: "Became law." },
  "HB 807": { id: 2453, lc: "LC2455", outcome: "Became law." },
  "HB 888": { id: 2667, lc: "LC2683", outcome: "Became law." },
  "SB 535": { id: 780, lc: "LC0780", outcome: "Became law." },
  "SB 329": { id: 1335, lc: "LC1337", outcome: "Did not pass." },
  "HB 278": { id: 3022, lc: "LC3071", outcome: "Became law." },
  "SB 532": { id: 705, lc: "LC0705", outcome: "Became law." },
  "SB 243": { id: 808, lc: "LC0808", outcome: "Became law." },
  "HB 492": { id: 886, lc: "LC0886", outcome: "Became law." },
  "SB 266": { id: 1654, lc: "LC1655", outcome: "Did not pass." },
  "HB 696": { id: 1495, lc: "LC1496", outcome: "Became law." },
  "HB 623": { id: 1494, lc: "LC1495", outcome: "Became law." },
  "HB 466": { id: 1423, lc: "LC1423", outcome: "Became law." },
  "HB 270": { id: 2337, lc: "LC2338", outcome: "Became law." },
  "HB 703": { id: 2338, lc: "LC2339", outcome: "Became law." },
  "HB 752": { id: 1727, lc: "LC1729", outcome: "Became law." },
  "HB 925": { id: 3596, lc: "LC3686", outcome: "Did not pass." },
  "HB 635": { id: 5357, lc: "LC4370", outcome: "Did not pass." },
  "HB 663": { id: 1318, lc: "LC1320", outcome: "Did not pass." },
  "SB 265": { id: 324, lc: "LC0324", outcome: "Became law." },
};

// Reviewed one-to-one: Montana Legislature legislator id → PolitiDex profile id (150 sitting members).
export const MT_LEGISLATOR_IDS = {
  4: "smith_mt", // Frank Smith → Frank J. Smith, HD 31
  6: "cohenour_mt", // Jill Cohenour → Jill Cohenour, HD 83
  8: "mcgillvray_mt", // Tom McGillvray → Tom McGillvray, SD 26
  9: "glimm_mt", // Carl Glimm → Carl Glimm, SD 3
  10: "caferro_mt", // Mary Caferro → Mary Caferro, HD 81
  15: "olsen_mt", // Andrea Olsen → Andrea Olsen, SD 48
  16: "fitzpatrick_mt", // Steve Fitzpatrick → Steve Fitzpatrick, HD 24
  17: "noland_mt", // Mark Noland → Mark Noland, SD 6
  18: "hertz_mt", // Greg Hertz → Greg Hertz, SD 7
  22: "dunwell_mt", // Mary Ann Dunwell → Mary Ann Dunwell, SD 42
  23: "loge_mt", // Denley Loge → Denley Loge, SD 45
  24: "ellis_mt", // Janet Ellis → Janet Ellis, SD 41
  26: "hayman_mt", // Denise Hayman → Denise Hayman, SD 32
  27: "hinkle_mt", // Jedediah Hinkle → Jedediah Hinkle, HD 67
  28: "trebas_mt", // Jeremy Trebas → Jeremy Trebas, SD 10
  29: "mandeville_mt", // Forrest Mandeville → Forrest Mandeville, SD 28
  31: "pope_mt", // Christopher Pope → Chris Pope, SD 33
  32: "tempel_mt", // Russ Tempel → Russel Tempel, SD 14
  33: "matt_regier", // Matt Regier → Matt Regier, SD 5
  34: "kerr_carpenter_mt", // Emma Kerr-Carpenter → Emma Kerr-Carpenter, SD 23
  37: "sue_vinton_mt", // Sue Vinton → Sue Vinton, SD 20
  38: "darling_mt", // Julie Darling → Julie Darling, HD 84
  39: "harvey_mt", // Derek Harvey → Derek Harvey, SD 37
  42: "jason_ellsworth", // Jason Ellsworth → Jason Ellsworth, SD 43
  43: "brewster_mt", // Larry Brewster → Larry Brewster, HD 43
  44: "fuller_mt", // John Fuller → John Fuller, SD 4
  45: "phalen_mt", // Bob Phalen → Bob Phalen, SD 17
  47: "nave_mt", // Fiona Nave → Fiona Nave, HD 56
  48: "bogner_mt", // Kenneth Bogner → Ken Bogner, SD 18
  49: "mitchell_mt", // Braxton Mitchell → Braxton Mitchell, HD 5
  50: "reksten_mt", // Linda Reksten → Linda Reksten, HD 13
  51: "keogh_mt", // Connie Keogh → Connie Keogh, HD 92
  53: "sullivan_mt", // Katie Sullivan → Katie Sullivan, HD 93
  56: "gist_mt", // Steve Gist → Steve Gist, HD 25
  57: "zolnikov_mt", // Katie Zolnikov → Katie Zolnikov, HD 44
  59: "regier_mt", // Amy Regier → Amy Regier, HD 6
  60: "kortum_mt", // Kelly Kortum → Kelly Kortum, HD 64
  61: "fielder_mt", // Paul Fielder → Paul Fielder, HD 14
  63: "schillinger_mt", // Jerry Schillinger → Jerry Schillinger, HD 34
  66: "parry_mt", // Gary Parry → Gary Parry, HD 35
  67: "caleb_hinkle_mt", // Caleb Hinkle → Caleb Hinkle, HD 68
  68: "walsh_mt", // Ken Walsh → Ken Walsh, HD 69
  69: "oblander_mt", // Greg Oblander → Greg Oblander, HD 38
  71: "deming_mt", // Lee Deming → Lee Deming, HD 54
  72: "thane_mt", // Mark Thane → Mark Thane, HD 89
  73: "matthews_mt", // Eric Matthews → Eric Matthews, HD 66
  75: "falk_mt", // Terry Falk → Terry Falk, HD 10
  76: "emrich_mt", // Daniel Emrich → Daniel Emrich, SD 11
  77: "george_nikolakakos_mt", // George Nikolakakos → George Nikolakakos, HD 22
  79: "kmetz_mt", // Greg Kmetz → Greg Kmetz, HD 36
  82: "baum_mt", // Denise Baum → Denise Baum, HD 45
  83: "barker_mt", // Brad Barker → Brad Barker, HD 55
  84: "karlen_mt", // Jonathan Karlen → Jonathan Karlen, HD 98
  86: "wirth_mt", // Zack Wirth → Zack Wirth, HD 17
  87: "esp_mt", // John Esp → John Esp, SD 29
  88: "cuffe_mt", // Mike Cuffe → Mike Cuffe, SD 1
  89: "daniel_zolnikov_mt", // Daniel Zolnikov → Daniel Zolnikov, SD 22
  90: "lenz_mt", // Dennis Lenz → Dennis Lenz, SD 25
  91: "curdy_mt", // Willis Curdy → Willis Curdy, SD 49
  92: "webber_mt", // Susan Webber → Susan Webber, SD 8
  94: "beard_mt", // Becky Beard → Becky Beard, SD 38
  96: "duram_mt", // Neil Duram → Neil Duram, HD 1
  97: "gillespie_mt", // Bruce "Butch" Gillespie → Butch Gillespie, SD 9
  99: "bedey_mt", // David Bedey → Dave Bedey, HD 86
  100: "marler_mt", // Marilyn Marler → Marilyn Marler, HD 94
  101: "pat_flowers", // Pat Flowers → Pat Flowers, SD 31
  102: "ler_mt", // Brandon Ler → Brandon Ler, HD 33
  103: "seekins_crowe_mt", // Kerri Seekins-Crowe → Kerri Seekins-Crowe, HD 39
  105: "gillette_mt", // Jane Gillette → Jane Gillette, HD 77
  106: "hawk_mt", // Donavon Hawk → Donavon Hawk, HD 72
  109: "essmann_mt", // Sherry Essmann → Sherry Essmann, HD 49
  110: "yakawich_mt", // Mike Yakawich → Mike Yakawich, SD 24
  111: "miner_mt", // Russ Miner → Russ Miner, HD 26
  112: "nicol_mt", // Nelly Nicol → Nelly Nicol, HD 53
  113: "vance_mt", // Shelley Vance → Shelley Vance, SD 34
  115: "tuss_mt", // Paul Tuss → Paul Tuss, HD 27
  116: "romano_mt", // Melissa Romano → Melissa Romano, HD 80
  117: "howell_mt", // SJ Howell → S.J. Howell, HD 100
  118: "windy_boy_mt", // Jonathan Windy Boy → Jonathan Windy Boy, SD 16
  119: "jones_mt", // Llew Jones → Llew Jones, HD 18
  121: "buttrey_mt", // Ed Buttrey → Ed Buttrey, HD 21
  122: "boldman_mt", // Ellie Boldman → Ellie Boldman, SD 47
  124: "manzella_mt", // Theresa Manzella → Theresa Manzella, SD 44
  125: "mckamey_mt", // Wendy McKamey → Wendy McKamey, SD 12
  126: "fern_mt", // Dave Fern → Dave Fern, SD 2
  128: "usher_mt", // Barry Usher → Barry Usher, SD 19
  134: "running_wolf_mt", // Tyson Running Wolf → Tyson Running Wolf, HD 16
  135: "kassmier_mt", // Josh Kassmier → Josh Kassmier, SD 13
  136: "fox_mt", // Mike Fox → Mike Fox, HD 32
  140: "france_mt", // Tom France → Tom France, HD 99
  142: "sprunger_mt", // Courtenay Sprunger → Courtenay Sprunger, HD 7
  143: "etchart_mt", // Jodee Etchart → Jodee Etchart, HD 51
  144: "lynch_mt", // Jennifer Lynch → Jennifer Lynch, HD 73
  145: "laura_smith_mt", // Laura Smith → Laura Smith, SD 40
  146: "carter_mt", // Bob Carter → Bob Carter, HD 96
  147: "zephyr_mt", // Zooey Zephyr → Zooey Zephyr, HD 95
  148: "john_fitzpatrick_mt", // John Fitzpatrick → John Fitzpatrick, HD 76
  150: "shane_morigeau_mt", // Shane Morigeau → Shane Morigeau, SD 50
  152: "lammers_mt", // Gayle Lammers → Gayle Lammers, SD 21
  154: "hunter_mt", // Gregg Hunter → Gregg Hunter, SD 15
  155: "tezak_mt", // Tony Tezak → Tony Tezak, SD 35
  156: "moore_mt", // Valerie Moore → Valerie Moore, HD 29
  157: "thiel_mt", // Morgan Thiel → Morgan Thiel, HD 30
  158: "maness_mt", // Shannon Maness → Shannon Maness, HD 70
  159: "cochran_mt", // Curtis Cochran → Curt Cochran, HD 90
  160: "ricci_mt", // Vince Ricci → Vince Ricci, SD 27
  161: "galt_mt", // Wylie Galt → Wylie Galt, SD 39
  162: "novak_mt", // Sara Novak → Sara Novak, SD 36
  163: "demarois_mt", // Scott DeMarois → Scott DeMarois, HD 71
  174: "schubert_mt", // Lukas Schubert → Lukas Schubert, HD 8
  175: "reavis_mt", // James Reavis → James Reavis, HD 47
  176: "muszkiewicz_mt", // Luke Muszkiewicz → Luke Muszkiewicz, HD 79
  177: "edwards_mt", // Becky Edwards → Becky Edwards, HD 61
  178: "isaly_mt", // Jamie Isaly → Jamie Isaly, HD 58
  179: "lee_mt", // Marc Lee → Marc Lee, HD 74
  180: "nikolakakos_mt", // Melissa Nikolakakos → Melissa Nikolakakos, HD 20
  181: "vinton_mt", // Mike Vinton → Mike Vinton, HD 40
  182: "kelly_mt", // Steven Kelly → Steve Kelly, HD 9
  183: "klakken_mt", // Shane Klakken → Shane Klakken, HD 37
  184: "strand_mt", // Peter Strand → Peter Strand, HD 63
  185: "crowe_mt", // Thedis Crowe → Thedis Crowe, HD 15
  186: "albus_mt", // Eric Albus → Eric Albus, HD 28
  197: "seckinger_mt", // Joshua Seckinger → Josh Seckinger, HD 62
  199: "love_mt", // Kathy Love → Kathy Love, HD 85
  200: "nicastro_mt", // Anthony Nicastro → Anthony Nicastro, HD 50
  201: "close_mt", // Brian Close → Brian Close, HD 65
  202: "overstreet_mt", // Greg Overstreet → Greg Overstreet, HD 88
  223: "elverum_mt", // Pete Elverum → Pete Elverum, HD 82
  225: "sharp_mt", // Tracy Sharp → Tracy Sharp, HD 12
  226: "byrne_mt", // Ed Byrne → Ed Byrne, HD 11
  227: "gregg_mt", // Randyn Gregg → Randyn Gregg, HD 78
  228: "fyant_mt", // Shelly Fyant → Shelly Fyant, HD 91
  229: "neumann_mt", // Cora Neumann → Cora Neumann, SD 30
  230: "bennett_mt", // Lyn Bennett → Lyn Bennett, HD 4
  231: "weber_mt", // Jane Weber → Jane Weber, HD 19
  232: "schomer_mt", // Curtis Schomer → Curtis Schomer, HD 48
  233: "sooktis_mt", // Jade Sooktis → Jade Sooktis, HD 41
  234: "griffith_mt", // Alanah Griffith → Alanah Griffith, HD 60
  236: "powers_mt", // Debo Powers → Debo Powers, HD 3
  237: "chip_fitzpatrick_mt", // Chip Fitzpatrick → Chip Fitzpatrick, HD 42
  239: "morigeau_mt", // Jacinda Morigeau → Jacinda Morigeau, SD 46
  240: "cunningham_mt", // Melody Cunningham → Melody Cunningham, HD 97
  241: "millett_mt", // Tom Millett → Tom Millett, HD 2
  272: "tilleman_mt", // Eric Tilleman → Eric Tilleman, HD 23
  293: "rosenzweig_mt", // Scott Rosenzweig → Scott Rosenzweig, HD 57
  304: "joy_mt", // Denise Joy → Denise Joy, HD 46
  307: "nelson_mt", // Terry Nelson → Terry Nelson, HD 87
  1829: "reinschmidt_mt", // Mark Reinschmidt → Mark Reinschmidt, HD 75
  1840: "zinn_mt", // Stacy Zinn → Stacy Zinn, HD 52
  1841: "fire_thunder_mt", // Katie Fire Thunder → Katie Fire Thunder, HD 59
};

// Members who served in the 2025 session and left office during 2025. They have no profile.
export const MT_DEPARTED = {
  98: "Bill Mercer (House HD 52, left Nov. 7, 2025)",
  104: "Ed Stafman (House HD 59, left Nov. 6, 2025)",
  138: "Marta Bertoglio (House HD 75, left July 18, 2025)",
  139: "Ron Marshall (House HD 87, left March 3, 2025)",
};

export const PASSAGE_STAGE = /^\(([HS])\) 3rd Reading(?: (?:Senate|House) Amendments| (?:Free )?Conference Committee Report)?$/;
export const PASSAGE_MOTIONS = new Set(["", "Do Pass", "Do Pass As Amended", "Do Concur", "Do Concur As Amended", "Do Adopt"]);
const CHAMBER_SIZE = { H: 100, S: 50 };
const CODE = { YES: "Y", NO: "N", ABSENT: "A", EXCUSED: "A" };

export const votesUrl = (billId) => "https://api.legmt.gov/bills/v1/votes/findByBillId?billId=" + billId;
export const billUrl = (ref) => "https://bills.legmt.gov/#/laws/bill/2/" + MT_BILLS[ref].lc + "?open_tab=sum";

/** Kept 3rd-reading passage votes of one bill's official vote list. */
export function passageVotes(list) {
  const out = [];
  for (const v of Array.isArray(list) ? list : []) {
    const stage = v?.billStatus?.billStatusCode?.name || "";
    const m = PASSAGE_STAGE.exec(stage);
    if (!m) continue;
    const motion = String(v.motion || "").trim();
    if (!PASSAGE_MOTIONS.has(motion)) continue;
    out.push({ v, stage, chamber: m[1], motion });
  }
  return out;
}

/** One kept record → { yes, no, other, rows: [[legislatorId, code]] }. Throws if the record is not clean. */
export function readRecord(v, chamber, label) {
  const rows = [], seen = new Set();
  for (const x of v.legislatorVotes || []) {
    const id = Number(x.legislatorId);
    if (!Number.isInteger(id)) throw new Error("record without a legislator id on " + label);
    if (seen.has(id)) throw new Error("legislator id " + id + " listed twice on " + label);
    seen.add(id);
    if (!(x.voteType in CODE)) throw new Error("unknown vote word " + x.voteType + " on " + label);
    rows.push([id, CODE[x.voteType]]);
  }
  if (rows.length !== CHAMBER_SIZE[chamber]) throw new Error("member list has " + rows.length + " rows, not " + CHAMBER_SIZE[chamber] + ", on " + label);
  const yes = rows.filter((r) => r[1] === "Y").length, no = rows.filter((r) => r[1] === "N").length;
  return { yes, no, other: rows.length - yes - no, rows };
}

const dayDiff = (a, b) => Math.abs(Date.parse(a + "T12:00:00Z") - Date.parse(b + "T12:00:00Z")) / 86400000;

/** Open States floor roll calls for the mapped bills: [{ bill, c, d, y, n }]. */
export function readOpenStates(dir) {
  const orgs = {};
  for (const l of fs.readFileSync(path.join(dir, "organizations.tsv"), "utf8").split("\n")) { const f = l.split("\t"); if (f[3]) orgs[f[3]] = f[5]; }
  const bills = {};
  for (const l of fs.readFileSync(path.join(dir, "bills.tsv"), "utf8").split("\n")) { const f = l.split("\t"); if (f[3]) bills[f[3]] = f[4]; }
  const vc = {};
  for (const l of fs.readFileSync(path.join(dir, "votecounts.tsv"), "utf8").split("\n")) { const f = l.split("\t"); if (f[3]) (vc[f[3]] ||= {})[f[1]] = +f[2]; }
  const out = [];
  for (const l of fs.readFileSync(path.join(dir, "voteevents.tsv"), "utf8").split("\n")) {
    const f = l.split("\t");
    const ch = orgs[f[12]];
    if (ch !== "lower" && ch !== "upper") continue;
    const c = vc[f[3]] || {};
    out.push({ bill: bills[f[9]], c: ch === "lower" ? "H" : "S", d: String(f[7]).slice(0, 10), y: c.yes || 0, n: c.no || 0 });
  }
  return out;
}

export function build(cache, openStates) {
  const rolls = [], bills = {};
  let matched = 0, unmatchedN = 0, osChecked = 0;
  for (const b of BILLS.bills) {
    const list = cache[b.bill];
    if (!list) throw new Error("no cached votes for " + b.bill);
    const st = b.sourceUrl;
    bills[b.bill] = { title: b.title, outcome: MT_BILLS[b.bill].outcome, sourceUrl: st };
    for (const { v, stage, chamber, motion } of passageVotes(list)) {
      const label = b.bill + " vote " + v.id;
      const rec = readRecord(v, chamber, label);
      const d = String(v.dateTime).slice(0, 10);
      if (openStates) {
        const hit = openStates.some((o) => o.bill === b.bill && o.c === chamber && o.y === rec.yes && o.n === rec.no && dayDiff(o.d, d) <= 1);
        if (!hit) throw new Error("Open States has no roll call with the same yes-no counts for " + label);
        osChecked++;
      }
      const vv = {}, unmatched = [];
      for (const [id, code] of rec.rows) {
        const pid = MT_LEGISLATOR_IDS[id];
        if (pid && !vv[pid]) { vv[pid] = code; matched++; }
        else { unmatched.push({ name: MT_DEPARTED[id] || "legislator id " + id, vote: code, why: pid ? "profile listed twice" : MT_DEPARTED[id] ? "left office in 2025; no profile" : "no profile fits" }); unmatchedN++; }
      }
      const stageText = stage.replace(/^\([HS]\) /, "");
      rolls.push({ b: b.bill, c: chamber, d, ts: String(v.dateTime), m: motion ? stageText + " · " + motion : stageText, r: v.billStatus?.result ? String(v.billStatus.result).replace(/_/g, " ").toLowerCase().replace(/^./, (s) => s.toUpperCase()) : null, t: [rec.yes, rec.no, rec.other], u: String(v.id), v: vv, ...(unmatched.length ? { unmatched } : {}) });
    }
  }
  rolls.sort((a, b) => a.ts.localeCompare(b.ts) || (+a.u) - (+b.u));
  return {
    _comment: "GENERATED by scripts/mt-legislature-votes-build.mjs build — do not edit by hand. Official Montana Legislature 3rd-reading floor votes on passage (api.legmt.gov/bills/v1/votes) for the bills in db/vr-montana-bills.json only. v maps a PolitiDex id to Y (yes), N (no) or A (absent or excused). u is the Legislature's vote id. A legislator id that does not fit exactly one profile (members who left office in 2025) is listed under unmatched, never guessed. Read only by netlify/lib/mt-legislature-votes.ts.",
    source: "Montana Legislature floor vote records (api.legmt.gov)",
    stats: { bills: BILLS.bills.length, rolls: rolls.length, matchedVotes: matched, unmatchedVotes: unmatchedN, openStatesChecked: osChecked },
    bills, rolls,
  };
}

function readCache() {
  const cache = {};
  for (const b of BILLS.bills) {
    const f = path.join(CACHE, b.bill.replace(" ", "") + ".json");
    if (fs.existsSync(f)) cache[b.bill] = JSON.parse(fs.readFileSync(f, "utf8"));
  }
  return cache;
}

async function get(url) {
  const r = await fetch(url, { headers: { "user-agent": "PolitiDex state record build (politidex.fyi)" } });
  if (!r.ok) throw new Error(url + " -> " + r.status);
  const t = await r.text();
  await new Promise((res) => setTimeout(res, 800));
  return t;
}

async function main() {
  const mode = process.argv[2];
  if (mode === "fetch") {
    fs.mkdirSync(CACHE, { recursive: true });
    for (const b of BILLS.bills) {
      const f = path.join(CACHE, b.bill.replace(" ", "") + ".json");
      if (!fs.existsSync(f)) fs.writeFileSync(f, await get(votesUrl(MT_BILLS[b.bill].id)));
    }
    console.log("fetch: cache ready");
  } else if (mode === "build") {
    const osDir = process.argv[3] || "/workspace/state-montana-notes/mt";
    const os = fs.existsSync(path.join(osDir, "voteevents.tsv")) ? readOpenStates(osDir) : null;
    if (!os) console.warn("build: Open States extract not found, skipping the Open States cross-check");
    const out = build(readCache(), os);
    fs.writeFileSync(OUT, JSON.stringify(out) + "\n");
    console.log("build:", JSON.stringify(out.stats));
  } else {
    console.error("usage: mt-legislature-votes-build.mjs fetch|build [openstates-dir]"); process.exit(2);
  }
}
if (import.meta.url === "file://" + process.argv[1]) await main();
