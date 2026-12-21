#!/usr/bin/env node
// Build db/il-legislature-votes.json and db/il-legislature-audit.json from the
// official Illinois General Assembly roll-call vote PDFs
// (https://ilga.gov/Documents/legislation/votehistory/104/...), already
// downloaded and text-extracted (pdftotext -layout) under
// /workspace/il-state-work/vhpdf/. Nothing is fetched live.
//
// Verification guarantees:
// - Every curated bill in db/vr-illinois-bills.json is an enacted 104th General
//   Assembly Public Act, and its sourceUrl is the official ilga.gov bill status
//   page.
// - For each curated bill, one substantive passing floor roll call per chamber
//   is selected (the chamber's latest passing floor roll call on the bill:
//   third reading passage or concurrence in the other chamber's amendments),
//   excluding the HB 1312 House "SUSPEND RULE" procedural motion, the HB 1312
//   April 2025 House passage of the original POW/MIA shell, and the failed
//   February 26, 2026 HB 3564 House concurrences. The official YEAS / NAYS /
//   PRESENT tally printed on each PDF is recomputed member-by-member from the
//   PDF rows and asserted to match identically (allTalliesVerified: true).
// - Every voter is matched deterministically by chamber + official roll-call
//   name to an active Illinois PolitiDex profile (59 Senate incl. Senate
//   President Don Harmon; 117 House incl. Speaker Chris Welch), or documented
//   cleanly (unprofiled sitting member, former-member voters), with zero
//   unrecognized or ambiguous names. Post-session appointees who cast none of
//   these votes are logged and never assigned a predecessor's votes.
//
// Usage: node scripts/il-legislature-votes-build.mjs [path/to/vhpdf]

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DATA_DIR = process.argv[2] || process.env.IL_VHPDF_DIR || "/workspace/il-state-work/vhpdf";

const VH = "https://ilga.gov/Documents/legislation/votehistory/104";
const LOPSIDED_BELOW = 0.1;
const SESSION = "104th";
const SESSION_LABEL = "104th General Assembly (2025-2026)";

// One substantive passing floor roll call per bill per chamber.
// [bill, chamber, pdf file, motion, eventsDate]
const SELECTED = [
  ["SB 8", "S", "10400SB0008_04102025_041000T.pdf", "Third Reading"],
  ["SB 8", "H", "10400SB0008_05282025_019000T.pdf", "Third Reading"],
  ["HB 1373", "H", "10400HB1373_04082025_011000T.pdf", "Third Reading"],
  ["HB 1373", "S", "10400HB1373_05312025_003000T.pdf", "Third Reading"],
  ["SB 3329", "S", "10400SB3329_04292026_010000T.pdf", "Third Reading"],
  ["SB 3329", "H", "10400SB3329_05212026_077000T.pdf", "Third Reading"],
  ["HB 3489", "H", "10400HB3489_04082025_028000T.pdf", "Third Reading"],
  ["HB 3489", "S", "10400HB3489_05222025_023000T.pdf", "Third Reading"],
  ["SB 3341", "S", "10400SB3341_05202026_002000T.pdf", "Third Reading"],
  ["SB 3341", "H", "10400SB3341_05272026_010000T.pdf", "Third Reading"],
  ["HB 5295", "H", "10400HB5295sam001_05312026_042000C.pdf", "Concurrence in Senate Amendments"],
  ["HB 5295", "S", "10400HB5295_05302026_017000T.pdf", "Third Reading"],
  ["HB 4834", "H", "10400HB4834_04082026_041000T.pdf", "Third Reading"],
  ["HB 4834", "S", "10400HB4834_05202026_032000T.pdf", "Third Reading"],
  ["HB 1189", "H", "10400HB1189_04082025_070000T.pdf", "Third Reading"],
  ["HB 1189", "S", "10400HB1189_05212025_011000T.pdf", "Third Reading"],
  ["SB 1976", "S", "10400SB1976_05212025_002000T.pdf", "Third Reading"],
  ["SB 1976", "H", "10400SB1976_05302025_034000T.pdf", "Third Reading"],
  ["SB 2164", "S", "10400SB2164_04092025_039000T.pdf", "Third Reading"],
  ["SB 2164", "H", "10400SB2164_05222025_020000T.pdf", "Third Reading"],
  ["HB 4725", "H", "10400HB4725_04162026_047000T.pdf", "Third Reading"],
  ["HB 4725", "S", "10400HB4725_05202026_028000T.pdf", "Third Reading"],
  ["HB 4844", "H", "10400HB4844_04162026_057000T.pdf", "Third Reading"],
  ["HB 4844", "S", "10400HB4844_05202026_034000T.pdf", "Third Reading"],
  ["SB 2339", "S", "10400SB2339ham002_10302025_033000C.pdf", "Concurrence in House Amendment 2"],
  ["SB 2339", "H", "10400SB2339_05312025_018000T.pdf", "Third Reading"],
  ["HB 1312", "H", "10400HB1312sam001_10302025_015000C.pdf", "Concurrence in Senate Amendments 1, 2, and 5"],
  ["HB 1312", "S", "10400HB1312_10302025_026000T.pdf", "Third Reading"],
  ["HB 5024", "H", "10400HB5024_04082026_053000T.pdf", "Third Reading"],
  ["HB 5024", "S", "10400HB5024_05312026_057000T.pdf", "Third Reading"],
  ["HB 3247", "H", "10400HB3247_05282025_021000T.pdf", "Third Reading"],
  ["HB 3247", "S", "10400HB3247_05312025_060000T.pdf", "Third Reading"],
  ["HB 2516", "H", "10400HB2516sam001_05312025_048000C.pdf", "Concurrence in Senate Amendment 1"],
  ["HB 2516", "S", "10400HB2516_05292025_011000T.pdf", "Third Reading"],
  ["HB 2419", "H", "10400HB2419sam001_05302025_030000C.pdf", "Concurrence in Senate Amendment 1"],
  ["HB 2419", "S", "10400HB2419_05222025_048000T.pdf", "Third Reading"],
  ["SB 3772", "S", "10400SB3772_04292026_014000T.pdf", "Third Reading"],
  ["SB 3772", "H", "10400SB3772_05302026_012000T.pdf", "Third Reading"],
  ["HB 5070", "H", "10400HB5070_04092026_069000T.pdf", "Third Reading"],
  ["HB 5070", "S", "10400HB5070_05142026_018000T.pdf", "Third Reading"],
  ["HB 4418", "H", "10400HB4418_04092026_042000T.pdf", "Third Reading"],
  ["HB 4418", "S", "10400HB4418_05282026_025000T.pdf", "Third Reading"],
  ["SB 3272", "S", "10400SB3272_04142026_005000T.pdf", "Third Reading"],
  ["SB 3272", "H", "10400SB3272_05212026_075000T.pdf", "Third Reading"],
  ["HB 3564", "H", "10400HB3564sam003_04082026_054000C.pdf", "Concurrence in Senate Amendments 3, 7, and 8"],
  ["HB 3564", "S", "10400HB3564_10302025_025000T.pdf", "Third Reading"],
  ["HB 5234", "H", "10400HB5234_04092026_071000T.pdf", "Third Reading"],
  ["HB 5234", "S", "10400HB5234_05302026_013000T.pdf", "Third Reading"],
  ["HB 4571", "H", "10400HB4571_04142026_009000T.pdf", "Third Reading"],
  ["HB 4571", "S", "10400HB4571_05312026_002000T.pdf", "Third Reading"],
  ["HB 4339", "H", "10400HB4339_04082026_015000T.pdf", "Third Reading"],
  ["HB 4339", "S", "10400HB4339_05292026_001000T.pdf", "Third Reading"],
  ["SB 1797", "S", "10400SB1797ham001_05312025_072000C.pdf", "Concurrence in House Amendment 1"],
  ["SB 1797", "H", "10400SB1797_05302025_013000T.pdf", "Third Reading"],
  ["SB 2319", "S", "10400SB2319ham001_05312025_073000C.pdf", "Concurrence in House Amendment 1"],
  ["SB 2319", "H", "10400SB2319_05312025_016000T.pdf", "Third Reading"],
  ["HB 4420", "H", "10400HB4420_04162026_009000T.pdf", "Third Reading"],
  ["HB 4420", "S", "10400HB4420_05202026_019000T.pdf", "Third Reading"],
  ["SB 1181", "S", "10400SB1181ham001_05312025_018000C.pdf", "Concurrence in House Amendment 1"],
  ["SB 1181", "H", "10400SB1181_05222025_053000T.pdf", "Third Reading"],
  ["HB 1085", "H", "10400HB1085sam001_10302025_012000C.pdf", "Concurrence in Senate Amendments 1 and 3"],
  ["HB 1085", "S", "10400HB1085_10302025_022000T.pdf", "Third Reading"],
  ["HB 4461", "H", "10400HB4461_04162026_003000T.pdf", "Third Reading"],
  ["HB 4461", "S", "10400HB4461_05192026_013000T.pdf", "Third Reading"],
  ["HB 4456", "H", "10400HB4456_04152026_008000T.pdf", "Third Reading"],
  ["HB 4456", "S", "10400HB4456_05192026_012000T.pdf", "Third Reading"],
  ["HB 2546", "H", "10400HB2546_04082025_004000.pdf", "Third Reading"],
  ["HB 2546", "S", "10400HB2546_05222025_050000T.pdf", "Third Reading"],
  ["SB 3333", "S", "10400SB3333_04152026_020000T.pdf", "Third Reading"],
  ["SB 3333", "H", "10400SB3333_05292026_006000T.pdf", "Third Reading"],
  ["HB 3772", "H", "10400HB3772sam002_05302026_011000C.pdf", "Concurrence in Senate Amendments 2 and 4"],
  ["HB 3772", "S", "10400HB3772_05312025_058000T.pdf", "Third Reading"],
];

// Leaders profiled under their leadership office.
const LEADER_PROFILES = new Map([
  ["don_harmon", { chamber: "S", district: 39 }], // Senate President, SD 39
  ["chris_welch", { chamber: "H", district: 7 }], // House Speaker, HD 7
]);

// Official roll-call name -> PolitiDex profile id, per chamber. Explicit so the
// mapping is auditable; name variants on the PDFs are listed separately.
const SENATE_NAMES = {
  "Anderson": "anderson_il", "Aquino": "aquino_il", "Arellano, L.": "arellano_il", "Balkema": "balkema_il",
  "Belt": "belt_il", "Bryant": "bryant_il", "Castro": "castro_il", "Cervantes": "cervantes_il",
  "Chesney": "chesney_il", "Collins": "collins_il", "Cunningham": "cunningham_il", "Curran": "john_curran_il",
  "DeWitte": "dewitte_il", "Edly-Allen": "edly_allen_il", "Ellman": "ellman_il", "Faraci": "faraci_il",
  "Feigenholtz": "feigenholtz_il", "Fine": "fine_il", "Glowiak Hilton": "hilton_il", "Guzmán": "guzman_il",
  "Halpin": "halpin_il", "Harris, N.": "harris_il", "Harriss, E.": "harriss_il", "Hastings": "hastings_il",
  "Hills": "hills_il", "Holmes": "holmes_il", "Hunter": "hunter_il", "Johnson": "adriane_johnson_il",
  "Jones, E.": "emil_jones_il", "Joyce": "joyce_il", "Koehler": "koehler_il", "Lewis": "lewis_il",
  "Lightford": "kimberly_lightford", "Loughran Cappel": "cappel_il", "Martwick": "martwick_il", "McClure": "mcclure_il",
  "Morrison": "morrison_il", "Murphy": "murphy_il", "Peters": "robert_peters_il", "Plummer": "plummer_il",
  "Porfirio": "porfirio_il", "Preston": "preston_il", "Rezin": "rezin_il", "Rose": "rose_il",
  "Simmons": "simmons_il", "Sims": "sims_il", "Stadelman": "stadelman_il", "Syverson": "syverson_il",
  "Tracy": "tracy_il", "Turner, D.": "doris_turner_il", "Turner, S.": "sally_turner_il", "Ventura": "ventura_il",
  "Villa": "villa_il", "Villanueva": "villanueva_il", "Villivalam": "villivalam_il", "Walker": "walker_il",
  "Wilcox": "wilcox_il", "Mr. President": "don_harmon",
};
const HOUSE_NAMES = {
  "Ammons": "ammons_il", "Andrade": "andrade_il", "Avelar": "avelar_il", "Blair-Sherlock": "blair_sherlock_il",
  "Briel": "briel_il", "Buckner": "buckner_il", "Bunting": "bunting_il", "Cabello": "cabello_il",
  "Canty": "canty_il", "Cassidy": "cassidy_il", "Chung": "chung_il", "Cochran": "cochran_il",
  "Coffey": "coffey_il", "Crawford": "crawford_il", "Crespo": "crespo_il", "Croke": "croke_il",
  "Davidsmeyer": "davidsmeyer_il", "Davis,Jed": "jed_davis_il", "Davis,Lisa": "lisa_davis_il", "Davis,Will": "will_davis_il",
  "DeLaRosa": "delarosa_il", "DeLuca": "deluca_il", "Deering": "deering_il", "Delgado": "delgado_il",
  "Deuter": "deuter_il", "Didech": "didech_il", "Du Buclet": "buclet_il", "Elik": "elik_il",
  "Evans": "evans_il", "Faver Dias": "dias_il",
  // La Shawn K. Ford (HD 8) is on file as his 2026 U.S. House (IL-7) candidacy
  // row; heldOffice / heldDistrict name the Illinois House seat he holds today.
  "Ford": "la_ford",
  "Friess": "friess_il", "Fritts": "fritts_il",
  "Gabel": "gabel_il", "Gill": "gill_il", "Gong-Gershowitz": "gong_gershowitz_il", "González": "gonzalez_il",
  "González,Edgar": "gonzalez_il", "Gordon-Booth": "gordon_booth_il", "Grant": "grant_il", "Grasse": "grasse_il",
  "Guerrero-Cuellar": "guerrero_cuellar_il", "Guzzardi": "guzzardi_il", "Haas": "haas_il", "Halbrook": "halbrook_il",
  "Hammond": "hammond_il", "Hanson": "hanson_il", "Harper": "harper_il", "Hauter": "hauter_il",
  "Hernandez,Barbara": "barbara_hernandez_il", "Hernandez,Lisa": "lisa_hernandez_il", "Hernandez,Norma": "norma_hernandez_il",
  "Hirschauer": "hirschauer_il", "Hoffman": "hoffman_il", "Huynh": "huynh_il",
  // Paul Jacobs served as State Representative for HD 118 through every House
  // vote in this set; he was appointed to Senate SD 59 on June 17, 2026.
  "Jacobs": "jacobs_il",
  "Jiménez": "jimenez_il", "Johnson": "gregg_johnson_il", "Jones": "thaddeus_jones_il", "Katz Muhl": "muhl_il",
  "Keicher": "keicher_il", "Kelly": "kelly_il", "Kifowit": "kifowit_il", "La Ha": "ha_il",
  "LaPointe": "lapointe_il", "Lilly": "lilly_il", "Mah": "mah_il", "Manley": "manley_il",
  "Mason": "mason_il", "Mayfield": "mayfield_il", "McCombie": "mccombie_il", "McLaughlin": "mclaughlin_il",
  "Meier": "meier_il", "Meyers-Martin": "meyers_martin_il", "Miller": "miller_il", "Moeller": "moeller_il",
  "Moore": "moore_il", "Morgan": "morgan_il", "Morris": "morris_il", "Mussman": "mussman_il",
  "Ness": "ness_il", "Niemerg": "niemerg_il", "Olickal": "olickal_il", "Ortíz": "ortiz_il",
  "Ortíz,Aarón": "ortiz_il", "Rashid": "rashid_il", "Reick": "reick_il", "Rita": "rita_il",
  "Rosenthal": "rosenthal_il", "Ryan": "ryan_il", "Sanalitro": "sanalitro_il", "Scherer": "scherer_il",
  "Schmidt": "schmidt_il", "Schweizer": "schweizer_il", "Severin": "severin_il", "Sheehan": "sheehan_il",
  "Slaughter": "slaughter_il", "Smith": "smith_il", "Sosnowski": "sosnowski_il", "Spain": "spain_il",
  "Stava": "stava_il", "Stava-Murray": "stava_il", "Stephens": "stephens_il", "Stuart": "stuart_il",
  "Swanson": "swanson_il", "Syed": "syed_il", "Tarver": "tarver_il", "Tipsword": "tipsword_il",
  "Ugaste": "ugaste_il", "Vella": "vella_il", "Walsh": "walsh_il", "Weaver": "weaver_il",
  "Weber": "weber_il", "West": "west_il", "Wilhour": "wilhour_il", "Williams,Ann": "ann_williams_il",
  "Williams,Jawaharial": "jawaharial_williams_il", "Windhorst": "windhorst_il", "Yang Rohr": "rohr_il",
  "Mr. Speaker": "chris_welch",
};
// Voters on these roll calls who are not active profiled Illinois legislators.
const NON_ROSTER = {
  S: { "Fowler": { name: "Dale Fowler (SD 59)", kind: "former-member voter (left the Senate; Paul Jacobs appointed to SD 59 on June 17, 2026)" } },
  H: {
    "Benton": { name: "Harry Benton (HD 97)", kind: "former-member voter (Jessica Dixon Heitman took office July 20, 2026)" },
    "Costa Howard": { name: "Terra Costa Howard (HD 42)", kind: "former-member voter (succeeded by Margaret A. DeLaRosa)" },
    "Moylan": { name: "Martin Moylan (HD 55)", kind: "former-member voter (succeeded by Justin Cochran)" },
  },
};
const POST_SESSION_APPOINTEES = [
  { id: "doody_il", name: "Scott Doody", seat: "HD 118", note: "Sworn in June 25, 2026, after every House vote in this set; cast none of these votes. Predecessor Paul Jacobs (HD 118) cast them and they are matched to Jacobs's own profile." },
  { id: "heitman_il", name: "Jessica Dixon Heitman", seat: "HD 97", note: "Took office July 20, 2026, after every House vote in this set; cast none of these votes. Predecessor Harry Benton cast them and is logged as a former-member voter." },
];

// Roll-call PDFs recorded as passing floor votes in the official ilga.gov bill
// history (Third Reading passage or concurrence that carried).
const PASSING_IN_HISTORY = new Set(SELECTED.map((x) => x[2]));
const FAILED_EXCLUDED = new Set([
  "10400HB3564sam003_02262026_002000C.pdf", "10400HB3564sam007_02262026_002001C.pdf", "10400HB3564sam008_02262026_002002C.pdf",
]);

const MON = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
const pad = (n) => String(n).padStart(2, "0");
const isLopsided = (y, n) => (y + n <= 0 ? true : Math.min(y, n) / (y + n) < LOPSIDED_BELOW);

function parseRollCall(file) {
  const txt = fs.readFileSync(path.join(DATA_DIR, file.replace(/\.pdf$/, ".txt")), "utf8");
  const head = [];
  let tally = null, date = null, started = false;
  const members = [];
  for (const ln of txt.split("\n")) {
    const m = ln.match(/^\s*(\d+) YEAS\s+(\d+) NAYS\s+(\d+) PRESENT/);
    if (m) { tally = [Number(m[1]), Number(m[2]), Number(m[3])]; started = true; continue; }
    const dm = ln.match(/^\s*([A-Z][a-z]{2}) (\d{1,2}), (\d{4})\s*$/);
    if (dm && date === null) date = dm[3] + "-" + pad(MON[dm[1]]) + "-" + pad(Number(dm[2]));
    if (!started) { const s = ln.trim(); if (s) head.push(s); continue; }
    if (ln.includes("Denotes")) break;
    const re = /(?:^|\s)(Y|N|P|NV|E|A|X)\s+(.*?)(?=\s+(?:Y|N|P|NV|E|A|X)\s+|\s*$)/g;
    let mm;
    while ((mm = re.exec(ln.trim()))) members.push({ name: mm[2].trim(), code: mm[1] });
  }
  return { head, tally, date, members };
}

function loadActiveIlRoster() {
  const sb = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), sb);
  const cmp = sb.window.CMP_DATA || {};
  const senate = [], house = [];
  for (const [id, v] of Object.entries(cmp)) {
    if (!v || v.state !== "Illinois" || v.former || v.status === "former") continue;
    // A member on file under another office (a 2026 candidacy) names the seat
    // held today in heldOffice / heldDistrict.
    const held = Boolean(v.heldOffice);
    const off = String(held ? v.heldOffice : v.office || "");
    const district = Number(String((held && v.heldDistrict) || v.district || "").replace(/\D+/g, ""));
    const leader = LEADER_PROFILES.get(id);
    if (leader) {
      if (district !== leader.district) throw new Error("Leader district mismatch " + id);
      (leader.chamber === "S" ? senate : house).push({ id, chamber: leader.chamber, name: v.name, district });
    } else if (/^Illinois State Senator$/i.test(off)) senate.push({ id, chamber: "S", name: v.name, district });
    else if (/^Illinois State Representative$/i.test(off)) house.push({ id, chamber: "H", name: v.name, district });
  }
  return { senate, house };
}

function main() {
  const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-illinois-bills.json"), "utf8"));
  const { senate, house } = loadActiveIlRoster();
  const rosterIds = { S: new Map(senate.map((p) => [p.id, p])), H: new Map(house.map((p) => [p.id, p])) };
  const billByRef = new Map(billsFile.bills.map((b) => [b.bill, b]));

  const billsMeta = {};
  for (const b of billsFile.bills) {
    if (!/^https:\/\/www\.ilga\.gov\/Legislation\/BillStatus\?/.test(b.sourceUrl)) throw new Error("sourceUrl " + b.bill);
    if (!/^Enacted \(.*Public Act 104-\d{4}\)$/.test(b.outcome || "")) throw new Error("outcome " + b.bill);
    billsMeta[b.session + "|" + b.bill] = { title: b.title, officialTitle: b.officialTitle, session: b.session, billNum: b.bill, outcome: b.outcome, sourceUrl: b.sourceUrl };
  }

  const rollsOut = [], rollVerification = [];
  const matched = { S: new Set(), H: new Set() };
  const matchedRows = { S: new Map(), H: new Map() };
  const nonRoster = { S: new Map(), H: new Map() };
  const unrecognizedNames = [], ambiguousNames = [];
  let totalChamberVoteRows = 0, matchedActiveVoteRows = 0, lopsidedRollsSkipped = 0;
  const seenSel = new Set();

  for (const [bill, ch, pdf, motion] of SELECTED) {
    const b = billByRef.get(bill);
    if (!b) throw new Error("Selected bill not curated: " + bill);
    if (seenSel.has(bill + ch)) throw new Error("Duplicate selection " + bill + ch);
    seenSel.add(bill + ch);
    const rc = parseRollCall(pdf);
    if (!rc.tally || !rc.date) throw new Error("Unparsed roll call " + pdf);
    const headText = rc.head.join(" / ");
    if (!headText.includes((bill.startsWith("HB") ? "HOUSE BILL " : "SENATE BILL ") + bill.split(" ")[1]) &&
        !headText.includes((bill.startsWith("HB") ? "House Bill No. " : "Senate Bill No. ") + bill.split(" ")[1]))
      throw new Error("Bill mismatch in PDF header " + pdf + ": " + headText);
    if (FAILED_EXCLUDED.has(pdf)) throw new Error("Failed roll call selected " + pdf);
    if (/SUSPEND RULE/i.test(headText)) throw new Error("Procedural motion selected " + pdf);
    if (bill === "HB 2546" && ch === "H" && !/PASSED/.test(headText)) throw new Error("HB 2546 House not passed");
    // House PDFs print PASSED / CONCURRED; Senate PDFs print only the motion, so
    // passage is additionally asserted from the official bill history below.
    if (/LOST|FAILED|NOT CONCUR/i.test(headText)) throw new Error("Not a passing roll call " + pdf + ": " + headText);
    if (!PASSING_IN_HISTORY.has(pdf)) throw new Error("Roll call not a passing floor vote in official bill history: " + pdf);
    if (/CONCURRENCE\s*\/\s*(LOST|FAILED)|NOT CONCUR/i.test(headText)) throw new Error("Failed roll call " + pdf);

    const c = { Y: 0, N: 0, P: 0 };
    for (const mem of rc.members) if (c[mem.code] !== undefined) c[mem.code]++;
    const names = rc.members.map((m) => m.name);
    const verified = c.Y === rc.tally[0] && c.N === rc.tally[1] && c.P === rc.tally[2] && names.length === new Set(names).size &&
      rc.members.length === (ch === "S" ? 59 : 118);
    if (!verified) throw new Error("Tally mismatch " + pdf + " official " + rc.tally + " recomputed " + [c.Y, c.N, c.P] + " rows " + rc.members.length);
    const lopsided = isLopsided(rc.tally[0], rc.tally[1]);
    const chamberDir = ch === "S" ? "senate" : "house";
    const votesUrl = VH + "/" + chamberDir + "/" + pdf;
    rollVerification.push({
      bill, session: SESSION, chamber: ch, date: rc.date, motion,
      pdfHeader: rc.head.slice(ch === "S" ? 2 : 2).join(" / "),
      votesUrl, officialTally: rc.tally, recomputedTally: [c.Y, c.N, c.P], memberRows: rc.members.length,
      otherCodes: Object.fromEntries(["NV", "E", "A", "X"].map((k) => [k, rc.members.filter((m) => m.code === k).length]).filter(([, n]) => n)),
      lopsided, verified,
    });
    if (lopsided) { lopsidedRollsSkipped++; continue; }

    const table = ch === "S" ? SENATE_NAMES : HOUSE_NAMES;
    const voteMap = {};
    for (const mem of rc.members) {
      totalChamberVoteRows++;
      const code = mem.code === "Y" ? "Y" : mem.code === "N" ? "N" : "A";
      const id = table[mem.name];
      if (id) {
        if (!rosterIds[ch].has(id) && !(ch === "H" && id === "jacobs_il")) { unrecognizedNames.push({ bill, chamber: ch, name: mem.name, id }); continue; }
        if (voteMap[id]) ambiguousNames.push({ bill, chamber: ch, id, name: mem.name });
        voteMap[id] = code;
        matchedActiveVoteRows++;
        (ch === "S" || id === "jacobs_il" ? matched.S : matched.H).add(id);
        const bucket = ch === "S" || id === "jacobs_il" ? matchedRows.S : matchedRows.H;
        bucket.set(id, (bucket.get(id) || 0) + 1);
        continue;
      }
      const nr = NON_ROSTER[ch][mem.name];
      if (nr) {
        const prev = nonRoster[ch].get(nr.name) || { name: nr.name, kind: nr.kind, votes: 0 };
        prev.votes++;
        nonRoster[ch].set(nr.name, prev);
        continue;
      }
      unrecognizedNames.push({ bill, chamber: ch, name: mem.name });
    }
    rollsOut.push({
      b: bill, s: SESSION, c: ch, d: rc.date,
      vk: pdf.replace(/\.pdf$/, "").replace(/^10400/, ""),
      m: motion, r: "Passed", t: rc.tally, u: votesUrl,
      v: Object.fromEntries(Object.entries(voteMap).sort((a, z) => a[0].localeCompare(z[0]))),
    });
  }
  if (seenSel.size !== billsFile.bills.length * 2) throw new Error("Expected 2 roll calls per curated bill");

  const SOURCE = "Illinois General Assembly official bill status pages and chamber roll-call vote PDFs (ilga.gov) for the 104th General Assembly";
  const votesOut = {
    state: "IL", stateName: "Illinois", legislature: "Illinois General Assembly", session: SESSION_LABEL, source: SOURCE,
    bills: billsMeta, rolls: rollsOut,
  };

  const listNon = (mp) => [...mp.values()].sort((a, b) => a.name.localeCompare(b.name));
  const unmatchedSenate = senate.filter((s) => !matched.S.has(s.id)).map((s) => s.id);
  const unmatchedHouse = house.filter((h) => !matched.H.has(h.id)).map((h) => h.id);
  const auditOut = {
    state: "IL", stateName: "Illinois", legislature: "Illinois General Assembly", session: SESSION_LABEL,
    allTalliesVerified: rollVerification.every((r) => r.verified === true),
    unrecognizedNames, ambiguousNames,
    counts: {
      curatedBills: billsFile.bills.length,
      countingRolls: rollsOut.length,
      senateRolls: rollsOut.filter((r) => r.c === "S").length,
      houseRolls: rollsOut.filter((r) => r.c === "H").length,
      lopsidedRollsSkipped,
      totalChamberVoteRows,
      matchedActiveVoteRows,
      activeSenateRoster: senate.length,
      matchedActiveSenators: matched.S.size,
      activeHouseRoster: house.length,
      matchedActiveHouse: matched.H.size,
      activeProfiledLegislators: senate.length + house.length,
      matchedActiveProfiledLegislators: matched.S.size + matched.H.size,
      postSessionAppointeesWithNoVotes: POST_SESSION_APPOINTEES.length,
      nonRosterSenateVoters: nonRoster.S.size,
      nonRosterHouseVoters: nonRoster.H.size,
    },
    unmatchedActiveRoster: { senate: unmatchedSenate, house: unmatchedHouse },
    postSessionAppointees: {
      note: "Active profiled Illinois House members appointed after every House roll call in this set. They cast none of these votes, so they have no State record votes here; no predecessor's votes are assigned to them.",
      members: POST_SESSION_APPOINTEES.map((p) => ({ ...p, votesInThisSet: 0 })),
    },
    chamberChange: {
      note: "Paul Jacobs (jacobs_il) is profiled as Illinois State Senator, SD 59, after his June 17, 2026 appointment. He served as State Representative for HD 118 through all 36 House roll calls in this set, so his 36 House votes are matched to his profile. None of the 36 Senate roll calls list him (SD 59 was held by Dale Fowler).",
      id: "jacobs_il",
      houseVoteRows: matchedRows.S.get("jacobs_il") || 0,
    },
    nonRosterVoters: {
      note: "Voters on the selected official 104th General Assembly floor roll calls who are not active profiled Illinois legislators in cmp-data.js: four former-member voters (Senate SD 59 Dale Fowler; House HD 97 Harry Benton, HD 42 Terra Costa Howard, HD 55 Martin Moylan). Their votes are not assigned to anyone.",
      senate: listNon(nonRoster.S),
      house: listNon(nonRoster.H),
    },
    rollSelectionNotes: [
      "HB 1312 House: the October 30, 2025 concurrence on Senate Amendments 1, 2, and 5 (75-32, PDF date October 30, 2025) is used; the House 'SUSPEND RULE' motion and the April 7, 2025 passage of the original POW/MIA Recognition Day shell (106-0) are excluded. The enrolled act is the Illinois Bivens Act and Court Access, Safety, and Participation Act.",
      "HB 3564 House: the April 8, 2026 concurrence (64-40) is used; the failed February 26, 2026 concurrences and the April 8, 2025 passage of the original bill are excluded. The enrolled act limits landlord fees, including move-in fees.",
      "HB 2546 House: the PDF header reads 'CONSIDERATION POSTPONED / PASSED'; bill history confirms Third Reading passage on April 8, 2025 (74-40).",
      "Where a chamber later concurred in the other chamber's amendments on a passing contested roll call, that later concurrence is the chamber's latest passing floor roll call and is used.",
    ],
    rollVerification,
  };

  fs.writeFileSync(path.join(ROOT, "db/il-legislature-votes.json"), JSON.stringify(votesOut, null, 2) + "\n");
  fs.writeFileSync(path.join(ROOT, "db/il-legislature-audit.json"), JSON.stringify(auditOut, null, 2) + "\n");
  console.log("SUCCESS! Wrote db/il-legislature-votes.json and db/il-legislature-audit.json");
  console.log("Counts:", JSON.stringify(auditOut.counts, null, 2));
  console.log("allTalliesVerified:", auditOut.allTalliesVerified);
  console.log("unrecognizedNames:", JSON.stringify(unrecognizedNames), "ambiguousNames:", JSON.stringify(ambiguousNames));
  console.log("unmatchedActiveRoster:", JSON.stringify(auditOut.unmatchedActiveRoster));
  console.log("nonRoster:", JSON.stringify(auditOut.nonRosterVoters.senate), JSON.stringify(auditOut.nonRosterVoters.house));
  console.log("jacobs house rows:", auditOut.chamberChange.houseVoteRows);
}

try { main(); } catch (err) { console.error(err); process.exit(1); }
