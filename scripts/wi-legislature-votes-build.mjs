#!/usr/bin/env node
// Build db/wi-legislature-votes.json and db/wi-legislature-audit.json from the
// official Wisconsin State Legislature proposal history pages
// (https://docs.legis.wisconsin.gov/2025/proposals/reg/<sen|asm>/bill/<bill>)
// and official Senate & Assembly floor roll-call vote pages
// (https://docs.legis.wisconsin.gov/document/votes/2025/<svXXXX|avXXXX>),
// already downloaded under /workspace/wi-state/src/. Nothing is fetched live.
//
// Verification guarantees:
// - Every curated bill in db/vr-wisconsin-bills.json is verified against its
//   official proposal page: verbatim officialTitle, enactment Act number or
//   Governor veto outcome, and exact date.
// - For each curated bill, one final binding floor passage/concurrence roll call
//   per chamber is parsed member-by-member from the official HTML roll-call
//   sheet (including Assembly PAIRED AYE / PAIRED NAY footers recorded as "A").
//   Every Aye / No / Absent-Not-Voting-Paired tally is recomputed from the named
//   member lists and reconciled against the official published header AND the
//   proposal history line.
// - Every member row across all 33 Senators and 99 Assembly Representatives is
//   stored in the roll's "members" map keyed by "S:"/"H:" plus the printed
//   roll-call name, with display names in "memberNames", so unprofiled
//   legislators and future crossover candidates can be matched without
//   re-downloading official roll calls.
// - All 132 active profiled Wisconsin state legislators in cmp-data.js (33 Senate,
//   99 Assembly) are matched deterministically to their official printed
//   roll-call names (including Speaker Robin Vos printed as "SPEAKER" and Rep.
//   Jenna Jacobson printed as "JACOBSON, J").
// - Lopsided roll calls (losing side under 10% of yes + no) are verified and
//   logged in db/wi-legislature-audit.json but excluded from counting rolls.
//
// Usage: node scripts/wi-legislature-votes-build.mjs [src dir]

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SRC = process.argv[2] || process.env.WI_SRC_DIR || "/workspace/wi-state/src";

const LOPSIDED_BELOW = 0.1;
const SESSION_LABEL = "2025-2026 Regular Session";

// [bill, chamber, voteId, date, expected [yea, nay, other], result]
const SELECTED = [
  ["AB 2", "S", "sv0086", "2025-10-14", [29, 4, 0], "Concurred in"],
  ["AB 2", "H", "av0006", "2025-02-19", [53, 45, 1], "Passed"],
  ["SB 279", "S", "sv0057", "2025-06-18", [17, 15, 1], "Passed"],
  ["SB 279", "H", "av0106", "2025-10-14", [85, 11, 3], "Concurred in as amended"],
  ["AB 89", "S", "sv0115", "2025-11-18", [27, 6, 0], "Concurred in as amended"],
  ["AB 89", "H", "av0023", "2025-03-13", [71, 26, 2], "Passed"],
  ["AB 598", "S", "sv0239", "2026-03-17", [28, 5, 0], "Concurred in"],
  ["AB 598", "H", "av0284", "2026-02-19", [77, 18, 4], "Passed"],
  ["AB 180", "S", "sv0224", "2026-03-17", [25, 8, 0], "Concurred in"],
  ["AB 180", "H", "av0291", "2026-02-19", [71, 22, 6], "Passed"],
  ["AB 453", "S", "sv0197", "2026-02-18", [28, 5, 0], "Concurred in as amended"],
  ["AB 453", "H", "av0097", "2025-10-07", [55, 39, 5], "Passed"],
  ["SB 533", "S", "sv0112", "2025-11-18", [29, 4, 0], "Passed"],
  ["SB 533", "H", "av0171", "2026-01-20", [81, 15, 3], "Concurred in"],
  ["AB 5", "S", "sv0088", "2025-10-14", [18, 15, 0], "Concurred in"],
  ["AB 5", "H", "av0010", "2025-02-19", [54, 43, 2], "Passed"],
  ["AB 39", "S", "sv0091", "2025-10-14", [17, 16, 0], "Concurred in"],
  ["AB 39", "H", "av0087", "2025-09-11", [51, 44, 4], "Passed"],
  ["AB 168", "S", "sv0094", "2025-10-14", [18, 15, 0], "Concurred in"],
  ["AB 168", "H", "av0041", "2025-04-22", [53, 42, 4], "Passed"],
  ["AB 308", "S", "sv0120", "2025-11-18", [21, 12, 0], "Concurred in"],
  ["AB 308", "H", "av0091", "2025-09-11", [51, 44, 4], "Passed"],
  ["SB 291", "S", "sv0103", "2025-11-18", [19, 14, 0], "Passed"],
  ["SB 291", "H", "av0267", "2026-02-19", [63, 31, 5], "Concurred in"],
  ["SB 7", "S", "sv0125", "2026-01-21", [18, 15, 0], "Passed"],
  ["SB 7", "H", "av0183", "2026-01-22", [55, 42, 2], "Concurred in as amended"],
  ["SB 277", "S", "sv0156", "2026-02-11", [18, 15, 0], "Passed"],
  ["SB 277", "H", "av0210", "2026-02-12", [53, 45, 1], "Concurred in as amended"],
  ["SB 498", "S", "sv0109", "2025-11-18", [17, 16, 0], "Passed"],
  ["SB 498", "H", "av0219", "2026-02-12", [53, 45, 1], "Concurred in"],
  ["AB 602", "S", "sv0147", "2026-01-21", [18, 15, 0], "Concurred in"],
  ["AB 602", "H", "av0121", "2025-11-19", [54, 44, 1], "Passed"],
  ["AB 100", "S", "sv0168", "2026-02-11", [18, 15, 0], "Concurred in"],
  ["AB 100", "H", "av0030", "2025-03-20", [51, 43, 5], "Passed"],
  ["AB 104", "S", "sv0171", "2026-02-11", [18, 15, 0], "Concurred in"],
  ["AB 104", "H", "av0033", "2025-03-20", [50, 43, 6], "Passed"],
  ["AB 461", "S", "sv0237", "2026-03-17", [21, 12, 0], "Concurred in"],
  ["AB 461", "H", "av0169", "2026-01-15", [61, 35, 3], "Passed"],
  ["SB 36", "S", "sv0127", "2026-01-21", [21, 12, 0], "Passed"],
  ["SB 36", "H", "av0259", "2026-02-19", [60, 31, 8], "Concurred in"],
];

// Profiled Wisconsin state legislators: official printed roll-call name -> PolitiDex profile id
const SENATE_NAMES = {
  FELZKOWSKI: "mary_felzkowski",
  LEMAHIEU: "devin_lemahieu",
  HESSELBEIN: "dianne_hesselbein",
  MARKLEIN: "marklein_wi",
  SMITH: "smith_wi",
  "JACQUE": "andre_jacque_wi",
  "WIMBERGER": "eric_wimberger_wi",
  "CARPENTER": "tim_carpenter_wi",
  "DRAKE": "dora_drake_wi",
  "HUTTON": "rob_hutton_wi",
  "JOHNSON": "latonya_johnson_wi",
  "LARSON": "chris_larson_wi",
  "HABUSH SINYKIN": "jodi_habush_sinykin_wi",
  "STAFSHOLT": "rob_stafsholt_wi",
  "NASS": "steve_nass_wi",
  "JAGLER": "john_jagler_wi",
  "KEYESKI": "sarah_keyeski_wi",
  "SPREITZER": "mark_spreitzer_wi",
  "RATCLIFF": "melissa_ratcliff_wi",
  "DASSLER-ALFHEI": "kristin_dassler_alfheim_wi",
  "CABRAL-GUEVARA": "rachael_cabral_guevara_wi",
  "FEYEN": "dan_feyen_wi",
  "WANGGAARD": "van_wanggaard_wi",
  "WIRCH": "robert_wirch_wi",
  "JAMES": "jesse_james_wi",
  "TESTIN": "patrick_testin_wi",
  "QUINN": "romaine_quinn_wi",
  "ROYS": "kelda_roys_wi",
  "BRADLEY": "julian_bradley_wi",
  "TOMCZYK": "cory_tomczyk_wi",
  "WALL": "jamie_wall_wi",
  "PFAFF": "brad_pfaff_wi",
  "KAPENGA": "chris_kapenga_wi",
};

const ASSEMBLY_NAMES = {
  SPEAKER: "robin_vos",
  NEUBAUER: "greta_neubauer",
  SHEEHAN: "sheehan_wi",
  ZIMMERMAN: "zimmerman_wi",
  "JACOBSON, J": "jacobson_wi",
  NOVAK: "novak_wi",
  DONOVAN: "donovan_wi",
  SNYDER: "snyder_wi",
  FRANKLIN: "franklin_wi",
  SPAUDE: "spaude_wi",
  EMERSON: "emerson_wi",
  MOSES: "moses_wi",
  DOYLE: "doyle_wi",
  "KITCHENS": "joel_kitchens_wi",
  "SORTWELL": "shae_sortwell_wi",
  "TUSLER": "ron_tusler_wi",
  "STEFFEN": "david_steffen_wi",
  "GOEBEN": "joy_goeben_wi",
  "BEHNKE": "elijah_behnke_wi",
  "KIRSCH": "karen_kirsch_wi",
  "ORTIZ-VELEZ": "sylvia_ortiz_velez_wi",
  "PRADO": "priscilla_prado_wi",
  "MADISON": "darrin_madison_wi",
  "TAYLOR": "sequanna_taylor_wi",
  "GOODWIN": "russell_goodwin_wi",
  "VINING": "robyn_vining_wi",
  "TENORIO": "angelito_tenorio_wi",
  "NEYLON": "adam_neylon_wi",
  "HAYWOOD": "kalan_haywood_wi",
  "MOORE OMOKUNDE": "supreme_moore_omokunde_wi",
  "ARNEY": "margaret_arney_wi",
  "CLANCY": "ryan_clancy_wi",
  "SINICKI": "christine_sinicki_wi",
  "RODRIGUEZ": "jessie_rodriguez_wi",
  "MELOTIK": "paul_melotik_wi",
  "ANDRACA": "deb_andraca_wi",
  "KNODL": "daniel_knodl_wi",
  "TITTL": "paul_tittl_wi",
  "BRILL": "lindee_brill_wi",
  "KREIBICH": "rob_kreibich_wi",
  "PRONSCHINSKE": "treig_pronschinske_wi",
  "AUGUST": "tyler_august_wi",
  "NEDWESKI": "amanda_nedweski_wi",
  "SWEARINGEN": "rob_swearingen_wi",
  "CALLAHAN": "calvin_callahan_wi",
  "MURSAU": "jeffrey_mursau_wi",
  "BORN": "mark_born_wi",
  "PENTERMAN": "william_penterman_wi",
  "DALLMAN": "alex_dallman_wi",
  "DESANTO": "karen_desanto_wi",
  "KURTZ": "tony_kurtz_wi",
  "MCCARVILLE": "maureen_mccarville_wi",
  "BROWN": "brienne_brown_wi",
  "ROE": "ann_roe_wi",
  "ANDERSON": "clinton_anderson_wi",
  "FITZGERALD": "joan_fitzgerald_wi",
  "UDELL": "randy_udell_wi",
  "HYSELL": "andrew_hysell_wi",
  "TRANEL": "travis_tranel_wi",
  "SNODGRASS": "lee_snodgrass_wi",
  "KAUFERT": "dean_kaufert_wi",
  "PALMERI": "lori_palmeri_wi",
  "GUSTAFSON": "nate_gustafson_wi",
  "MURPHY": "david_murphy_wi",
  "PETERSEN": "kevin_petersen_wi",
  "GUNDRUM": "rick_gundrum_wi",
  "BROOKS": "robert_brooks_wi",
  "O'CONNOR": "jerry_o_connor_wi",
  "CRUZ": "angelina_cruz_wi",
  "WITTKE": "robert_wittke_wi",
  "MCGUIRE": "tip_mcguire_wi",
  "DESMIDT": "ben_desmidt_wi",
  "ARMSTRONG": "david_armstrong_wi",
  "SUMMERFIELD": "rob_summerfield_wi",
  "HURD": "karen_hurd_wi",
  "VANDERMEER": "nancy_vandermeer_wi",
  "MIRESSE": "vincent_miresse_wi",
  "KRUG": "scott_krug_wi",
  "STROUD": "angela_stroud_wi",
  "GREEN": "chanz_green_wi",
  "TUCKER": "duke_tucker_wi",
  "HONG": "francesca_hong_wi",
  "MAYADEV": "renuka_mayadev_wi",
  "STUBBS": "shelia_stubbs_wi",
  "SUBECK": "lisa_subeck_wi",
  "BARE": "mike_bare_wi",
  "JOERS": "alex_joers_wi",
  "ALLEN": "scott_allen_wi",
  "MAXEY": "dave_maxey_wi",
  "WICHGERS": "chuck_wichgers_wi",
  "SPIROS": "john_spiros_wi",
  "JACOBSON, B": "brent_jacobson_wi",
  "RIVERA-WAGNER": "amaad_rivera_wagner_wi",
  "PHELPS": "christian_phelps_wi",
  "BILLINGS": "jill_billings_wi",
  "JOHNSON": "tara_johnson_wi",
  "DUCHOW": "cindi_duchow_wi",
  "PIWOWARCZYK": "jim_piwowarczyk_wi",
  "DITTRICH": "barbara_dittrich_wi",
};

const isLopsided = (y, n) => (y + n <= 0 ? true : Math.min(y, n) / (y + n) < LOPSIDED_BELOW);
const code = (bill) => bill.replace(/\s+/g, "").toUpperCase();
const billUrl = (bill) => {
  const c = code(bill).toLowerCase();
  const ch = c.startsWith("sb") ? "sen" : "asm";
  return "https://docs.legis.wisconsin.gov/2025/proposals/reg/" + ch + "/bill/" + c;
};
const voteUrl = (vid) => "https://docs.legis.wisconsin.gov/document/votes/2025/" + vid;
const pad = (n) => String(n).padStart(2, "0");
const isoUs = (d) => {
  const [m, dd, y] = d.split("/");
  return y + "-" + pad(m) + "-" + pad(dd);
};

function decodeHtml(s) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function cleanText(s) {
  return decodeHtml(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

function parseProposal(bill) {
  const fp = path.join(SRC, "prop-" + code(bill) + ".html");
  const html = fs.readFileSync(fp, "utf8");
  const titleM = html.match(/Relating to:\s*([^<]+)/i);
  const officialTitle = titleM ? "Relating to: " + cleanText(titleM[1]) : null;
  const actM = html.match(/2025\s+Wisconsin\s+Act\s+(\d+)/i);
  const actNum = actM ? Number(actM[1]) : null;
  const rawTrs = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((m) => m[1]);
  const voteRows = {};
  for (const r of rawTrs) {
    const vm2 = r.match(/href="\/document\/votes\/2025\/([sa]v\d+)"[^>]*>Ayes\s+(\d+),\s*Noes\s+(\d+)/i);
    if (vm2) {
      const dm = r.match(/(\d{1,2}\/\d{1,2}\/\d{4})/);
      voteRows[vm2[1]] = {
        date: dm ? isoUs(dm[1]) : null,
        ayes: Number(vm2[2]),
        noes: Number(vm2[3]),
        text: cleanText(r),
      };
    }
  }
  const vetoed = /Report vetoed by the Governor/i.test(html);
  return { officialTitle, actNum, vetoed, voteRows };
}

function parseSenateVote(vid) {
  const html = fs.readFileSync(path.join(SRC, "vote-" + vid + ".html"), "utf8");
  const billM = html.match(/<b style="font-size: 1\.2em">([^<]+)<\/b>/i);
  const motionM = html.match(/<b>([^<]+)<\/b><br>/i);
  const doc = html.slice(html.indexOf('<table class="senate">'));
  const rows = [...doc.matchAll(/<td class="vote-count">([^<]+)<\/td>\s*<td>([\s\S]*?)<\/table>/gi)];
  const official = { Y: 0, N: 0, A: 0 };
  const members = {};
  for (const r of rows) {
    const label = r[1].trim().toUpperCase();
    const numM = label.match(/(\d+)/);
    const num = numM ? Number(numM[1]) : 0;
    let c = "A";
    if (label.startsWith("AYES")) { c = "Y"; official.Y += num; }
    else if (label.startsWith("NOES") || label.startsWith("NAYS")) { c = "N"; official.N += num; }
    else { c = "A"; official.A += num; }
    const names = [...r[2].matchAll(/<td>([^<]+)<\/td>/gi)].map((m) => cleanText(m[1])).filter(Boolean);
    for (const nm of names) {
      if (nm in members) throw new Error("Duplicate Senate member " + nm + " in " + vid);
      members[nm] = c;
    }
  }
  return {
    bill: billM ? cleanText(billM[1]) : null,
    motion: motionM ? cleanText(motionM[1]) : "PASSAGE",
    official,
    members,
  };
}

function parseAssemblyVote(vid) {
  const html = fs.readFileSync(path.join(SRC, "vote-" + vid + ".html"), "utf8");
  const billM = html.match(/<b style="font-size: 1\.2em">([^<]+)<\/b>/i);
  const motionM = html.match(/<b>([^<]+)<\/b><br>/i);
  const hdrM = html.match(
    /AYES\s*-\s*(\d+)[\s\S]{0,40}?NAYS\s*-\s*(\d+)[\s\S]{0,40}?NOT VOTING\s*-\s*(\d+)(?:[\s\S]{0,40}?PAIRED\s*-\s*(\d+))?/i
  );
  if (!hdrM) throw new Error("Missing Assembly tally header in " + vid);
  const official = {
    Y: Number(hdrM[1]),
    N: Number(hdrM[2]),
    A: Number(hdrM[3]) + Number(hdrM[4] || 0),
    nv: Number(hdrM[3]),
    paired: Number(hdrM[4] || 0),
  };
  const members = {};
  const trs = [
    ...html.matchAll(
      /<tr>\s*<td>([^<]*)<\/td>\s*<td>([^<]*)<\/td>\s*<td>([^<]*)<\/td>\s*<td class="name">([^<]+)<\/td>\s*<td>([^<]*)<\/td>\s*<\/tr>/gi
    ),
  ];
  for (const tr of trs) {
    const a = tr[1].trim().toUpperCase();
    const n = tr[2].trim().toUpperCase();
    const name = cleanText(tr[4]);
    if (!name) continue;
    let c = "A";
    if (a === "Y" || a === "A") c = "Y";
    else if (n === "N") c = "N";
    else c = "A";
    if (name in members) throw new Error("Duplicate Assembly member " + name + " in " + vid);
    members[name] = c;
  }
  // Parse PAIRED AYE: / PAIRED NAY: footer lines (paired members are omitted from the main table)
  const pairedMatches = [...html.matchAll(/PAIRED\s+(?:AYE|NAY)\s*:\s*([^<]+)/gi)];
  for (const pm of pairedMatches) {
    const names = cleanText(pm[1]).split(/[,;]/).map((x) => x.trim()).filter(Boolean);
    for (const nm of names) {
      if (nm in members) throw new Error("Paired member already in table: " + nm + " in " + vid);
      members[nm] = "A";
    }
  }
  return {
    bill: billM ? cleanText(billM[1]) : null,
    motion: motionM ? cleanText(motionM[1]) : "PASSAGE",
    official,
    members,
  };
}

function loadActiveWiRoster() {
  const sb = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), sb);
  const cmp = sb.window.CMP_DATA || {};
  const senate = [], house = [];
  for (const [id, v] of Object.entries(cmp)) {
    if (!v || v.state !== "Wisconsin" || v.former || v.status === "former") continue;
    const off = String(v.office || "");
    if (/^(Wisconsin State Senator|State Senate President|State Senate Majority Leader|State Senate Minority Leader)$/i.test(off)) {
      senate.push({ id, chamber: "S", name: v.name, district: String(v.district || off) });
    } else if (/^(Wisconsin State Representative|State Assembly Speaker|State Assembly Minority Leader)$/i.test(off)) {
      house.push({ id, chamber: "H", name: v.name, district: String(v.district || off) });
    }
  }
  return { senate, house };
}

function main() {
  const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-wisconsin-bills.json"), "utf8"));
  const { senate, house } = loadActiveWiRoster();
  if (senate.length !== 33 || house.length !== 99) {
    throw new Error("Unexpected active WI roster: " + senate.length + " S / " + house.length + " H");
  }
  const rosterIds = {
    S: new Map(senate.map((p) => [p.id, p])),
    H: new Map(house.map((p) => [p.id, p])),
  };
  for (const id of Object.values(SENATE_NAMES)) {
    if (!rosterIds.S.has(id)) throw new Error("Senate profile not on active roster: " + id);
  }
  for (const id of Object.values(ASSEMBLY_NAMES)) {
    if (!rosterIds.H.has(id)) throw new Error("Assembly profile not on active roster: " + id);
  }

  const billsMeta = {};
  const billVerification = [];
  const proposalsByBill = {};

  for (const b of billsFile.bills) {
    if (b.sourceUrl !== billUrl(b.bill)) throw new Error("sourceUrl mismatch for " + b.bill);
    const prop = parseProposal(b.bill);
    if (prop.officialTitle !== b.officialTitle) {
      throw new Error("officialTitle mismatch for " + b.bill + ": got " + prop.officialTitle);
    }
    if (b.outcome.startsWith("Enacted")) {
      if (!prop.actNum || !b.outcome.includes("2025 Wisconsin Act " + prop.actNum)) {
        throw new Error("Act number mismatch for " + b.bill + ": " + prop.actNum);
      }
    } else if (b.outcome.startsWith("Vetoed")) {
      if (!prop.vetoed || prop.actNum) {
        throw new Error("Veto outcome mismatch for " + b.bill);
      }
    } else {
      throw new Error("Unexpected outcome for " + b.bill + ": " + b.outcome);
    }
    proposalsByBill[b.bill] = prop;
    billsMeta[b.bill] = {
      title: b.title,
      officialTitle: b.officialTitle,
      session: b.session,
      billNum: b.bill,
      outcome: b.outcome,
      sourceUrl: b.sourceUrl,
    };
    billVerification.push({
      bill: b.bill,
      year: b.year,
      actNumber: prop.actNum,
      vetoed: prop.vetoed,
      outcome: b.outcome,
      sourceUrl: b.sourceUrl,
    });
  }

  const rolls = [];
  const lopsidedSkipped = [];
  const memberNames = {};
  const profiledCounts = {};
  for (const p of [...senate, ...house]) {
    profiledCounts[p.id] = {
      name: p.name,
      chamber: p.chamber,
      district: p.district,
      matchedRollCallName: null,
      countingVotes: 0,
      absentVotes: 0,
    };
  }

  for (const [bill, chamber, vid, expDate, expTally, resultLabel] of SELECTED) {
    const prop = proposalsByBill[bill];
    if (!prop) throw new Error("Selected bill missing from vr-wisconsin-bills.json: " + bill);
    const histRow = prop.voteRows[vid];
    if (!histRow) throw new Error("Vote " + vid + " not found in proposal history for " + bill);
    if (histRow.date !== expDate) {
      throw new Error("Date mismatch for " + bill + " " + vid + ": expected " + expDate + " got " + histRow.date);
    }
    const parsed = chamber === "S" ? parseSenateVote(vid) : parseAssemblyVote(vid);
    if (parsed.bill !== bill) {
      throw new Error("Vote sheet bill mismatch for " + vid + ": expected " + bill + " got " + parsed.bill);
    }
    const y = Object.values(parsed.members).filter((c) => c === "Y").length;
    const n = Object.values(parsed.members).filter((c) => c === "N").length;
    const a = Object.values(parsed.members).filter((c) => c === "A").length;
    if (y !== parsed.official.Y || n !== parsed.official.N || a !== parsed.official.A) {
      throw new Error("Member tally mismatch on " + vid + ": parsed " + [y, n, a] + " vs official " + JSON.stringify(parsed.official));
    }
    if (y !== histRow.ayes || n !== histRow.noes) {
      throw new Error("History tally mismatch on " + vid + ": " + [y, n] + " vs " + [histRow.ayes, histRow.noes]);
    }
    if (y !== expTally[0] || n !== expTally[1] || a !== expTally[2]) {
      throw new Error("Expected tally mismatch on " + vid + ": got " + [y, n, a] + " expected " + expTally);
    }
    const expectedSize = chamber === "S" ? 33 : 99;
    if (y + n + a !== expectedSize) {
      throw new Error("Chamber size mismatch on " + vid + ": got " + (y + n + a) + " expected " + expectedSize);
    }

    const nameMap = chamber === "S" ? SENATE_NAMES : ASSEMBLY_NAMES;
    const v = {};
    const membersOut = {};
    for (const [printed, voteCode] of Object.entries(parsed.members).sort((a, b) => a[0].localeCompare(b[0]))) {
      const mKey = chamber + ":" + printed;
      membersOut[mKey] = voteCode;
      if (!memberNames[mKey]) {
        memberNames[mKey] = printed === "SPEAKER" ? "SPEAKER (Vos)" : printed;
      }
      const pid = nameMap[printed];
      if (pid) {
        v[pid] = voteCode;
        profiledCounts[pid].matchedRollCallName = printed;
        if (voteCode === "Y" || voteCode === "N") profiledCounts[pid].countingVotes++;
        else profiledCounts[pid].absentVotes++;
      }
    }

    // Ensure every profiled legislator in this chamber appeared on this roll call
    for (const [printed, pid] of Object.entries(nameMap)) {
      if (!(pid in v)) throw new Error("Profiled legislator " + pid + " (" + printed + ") missing from " + vid);
    }

    if (isLopsided(y, n)) {
      lopsidedSkipped.push({ bill, chamber, voteId: vid, date: expDate, tally: [y, n, a], sourceUrl: voteUrl(vid) });
      continue;
    }

    rolls.push({
      b: bill,
      s: "2025-2026",
      c: chamber,
      d: expDate,
      vk: "wi_2025_" + vid,
      m: parsed.motion,
      r: resultLabel,
      t: [y, n, a],
      u: voteUrl(vid),
      v,
      members: membersOut,
    });
  }

  // Sort rolls deterministically: newest date first, then bill, then chamber
  rolls.sort((a, b) => (a.d !== b.d ? (a.d < b.d ? 1 : -1) : a.b !== b.b ? a.b.localeCompare(b.b) : a.c.localeCompare(b.c)));

  const sortedMemberNames = {};
  for (const k of Object.keys(memberNames).sort()) sortedMemberNames[k] = memberNames[k];

  const votesOut = {
    state: "WI",
    stateName: "Wisconsin",
    legislature: "Wisconsin Legislature",
    session: SESSION_LABEL,
    source: billsFile.source,
    bills: billsMeta,
    memberNames: sortedMemberNames,
    rolls,
  };

  const totalMemberRows = rolls.reduce((acc, r) => acc + Object.keys(r.members).length, 0);
  const senateCount = Object.keys(sortedMemberNames).filter((k) => k.startsWith("S:")).length;
  const assemblyCount = Object.keys(sortedMemberNames).filter((k) => k.startsWith("H:")).length;

  const auditOut = {
    state: "WI",
    stateName: "Wisconsin",
    legislature: "Wisconsin Legislature",
    session: SESSION_LABEL,
    curatedBills: billsFile.bills.length,
    enactedActs: billVerification.filter((b) => b.actNumber !== null).length,
    vetoedBills: billVerification.filter((b) => b.vetoed).length,
    countingRolls: rolls.length,
    lopsidedSkipped,
    storedChamberMembers: { senate: senateCount, assembly: assemblyCount, totalMemberRows },
    crossoverCandidates: [],
    profiledLegislators: profiledCounts,
    billVerification,
  };

  fs.writeFileSync(path.join(ROOT, "db/wi-legislature-votes.json"), JSON.stringify(votesOut, null, 1) + "\n");
  fs.writeFileSync(path.join(ROOT, "db/wi-legislature-audit.json"), JSON.stringify(auditOut, null, 1) + "\n");
  console.log(
    "Built db/wi-legislature-votes.json (" +
      rolls.length +
      " counting rolls, " +
      totalMemberRows +
      " member rows across " +
      senateCount +
      " Senators & " +
      assemblyCount +
      " Assembly Reps, " +
      Object.keys(profiledCounts).length +
      " profiled WI legislators matched)"
  );
}

main();
