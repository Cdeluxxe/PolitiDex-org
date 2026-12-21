#!/usr/bin/env node
// Build db/ar-legislature-votes.json and db/ar-legislature-audit.json from the
// official Arkansas General Assembly bill detail pages and Senate/House floor
// roll-call vote pages (https://arkleg.state.ar.us/Bills/Detail?id=... and
// /Bills/Votes?id=...&rcs=...), already downloaded and parsed under
// /workspace/ar-state-work/ (floors.json). Act numbers and approval dates come
// from the official Act PDFs (/Acts/FTPDocument .../ACTS/<session>/Public/<n>.pdf).
// Nothing is fetched live.
//
// Verification guarantees:
// - Every curated bill in db/vr-arkansas-bills.json is an enacted 95th General
//   Assembly Act (2025 Regular Session, or the 2026 First Extraordinary
//   Session), its Act number and bill number match the official Acts index and
//   Act PDF, the approval date in its outcome matches the "APPROVED" line of
//   the Act PDF, and its sourceUrl is the official arkleg.state.ar.us bill page.
// - For each curated bill, one substantive passing floor roll call per chamber
//   is selected: the chamber's latest passing third reading roll call (in
//   Arkansas the originating chamber's concurrence in the other chamber's
//   amendment is taken as a later third reading vote), excluding emergency
//   clause, expungement, and reconsideration motions and failed votes. The
//   official Yeas / Nays / Non Voting / Present / Excused tally printed on each
//   roll-call page is recomputed member-by-member from the named voter lists
//   and asserted to match identically (allTalliesVerified: true).
// - Every voter is matched deterministically by chamber + official roll-call
//   name to an active Arkansas PolitiDex profile (33 Senate, 100 House), or
//   documented as a former or unprofiled member (Senate: Jonathan Dismang SD 18,
//   Ben Gilmore SD 1, Fredrick Love SD 15, Gary Stubblefield SD 26; House:
//   Austin McCollum HD 8, Carlton Wing HD 70, Stan Berry HD 44), with zero
//   unrecognized or ambiguous names.
// - Lopsided roll calls (losing side under 10% of yeas + nays) would be
//   verified and logged but not written as counting rolls.
//
// Usage: node scripts/ar-legislature-votes-build.mjs [path/to/floors.json]

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const FLOORS = process.argv[2] || process.env.AR_FLOORS_JSON || "/workspace/ar-state-work/floors.json";

const BILL_URL = "https://arkleg.state.ar.us/Bills/Detail?id=";
const VOTE_URL = "https://arkleg.state.ar.us/Bills/Votes?id=";
const LOPSIDED_BELOW = 0.1;
const SESSION_LABEL = "95th General Assembly (2025 Regular Session and 2026 First Extraordinary Session)";
const MONTHS = ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// One substantive passing floor roll call per bill per chamber:
// [session/bill, chamber, rcs, expected [yeas, nays]]
const SELECTED = [
  ["2026S1/HB 1001", "H", "1695", [79, 17]],
  ["2026S1/HB 1001", "S", "1637", [27, 6]],
  ["2025R/HB 1489", "H", "403", [67, 23]],
  ["2025R/HB 1489", "S", "487", [26, 9]],
  ["2025R/SB 591", "S", "1108", [29, 6]],
  ["2025R/SB 591", "H", "1386", [63, 17]],
  ["2025R/SB 437", "S", "1347", [18, 14]],
  ["2025R/SB 437", "H", "1364", [73, 11]],
  ["2025R/HB 1204", "H", "53", [71, 18]],
  ["2025R/HB 1204", "S", "110", [18, 17]],
  ["2025R/SB 3", "S", "180", [24, 6]],
  ["2025R/SB 3", "H", "130", [65, 27]],
  ["2025R/HB 1222", "H", "137", [62, 30]],
  ["2025R/HB 1222", "S", "266", [25, 8]],
  ["2025R/SB 207", "S", "339", [25, 9]],
  ["2025R/SB 207", "H", "326", [67, 26]],
  ["2025R/HB 1974", "H", "1168", [76, 20]],
  ["2025R/HB 1974", "S", "1336", [29, 6]],
  ["2025R/SB 426", "S", "765", [28, 5]],
  ["2025R/SB 426", "H", "1141", [73, 20]],
  ["2025R/SB 624", "S", "956", [19, 4]],
  ["2025R/SB 624", "H", "1297", [77, 16]],
  ["2025R/HB 1512", "H", "557", [81, 17]],
  ["2025R/HB 1512", "S", "595", [27, 6]],
  ["2025R/SB 520", "S", "962", [22, 7]],
  ["2025R/SB 520", "H", "1253", [68, 22]],
  ["2025R/HB 1916", "H", "1091", [73, 16]],
  ["2025R/HB 1916", "S", "1307", [29, 6]],
  ["2025R/HB 1142", "H", "862", [79, 13]],
  ["2025R/HB 1142", "S", "1189", [29, 6]],
  ["2025R/HB 1365", "H", "944", [60, 24]],
  ["2025R/HB 1365", "S", "1292", [24, 6]],
  ["2025R/SB 223", "S", "327", [25, 8]],
  ["2025R/SB 223", "H", "662", [79, 17]],
  ["2025R/SB 433", "S", "637", [27, 4]],
  ["2025R/SB 433", "H", "1002", [71, 20]],
  ["2025R/HB 1060", "H", "176", [70, 16]],
  ["2025R/HB 1060", "S", "259", [27, 6]],
  ["2025R/HB 1706", "H", "816", [79, 14]],
  ["2025R/HB 1706", "S", "1248", [28, 4]],
];

// Official Act number and "APPROVED" date from the official Act PDF, keyed by session/bill.
const ACTS = {
  "2026S1/HB 1001": [1, "5/6/26"],
  "2025R/HB 1489": [302, "3/18/25"],
  "2025R/SB 591": [973, "4/22/25"],
  "2025R/SB 437": [945, "4/21/25"],
  "2025R/HB 1204": [28, "2/11/25"],
  "2025R/SB 3": [116, "2/18/25"],
  "2025R/HB 1222": [154, "2/25/25"],
  "2025R/SB 207": [218, "2/27/25"],
  "2025R/HB 1974": [948, "4/21/25"],
  "2025R/SB 426": [654, "4/16/25"],
  "2025R/SB 624": [732, "4/17/25"],
  "2025R/HB 1512": [341, "3/18/25"],
  "2025R/SB 520": [747, "4/17/25"],
  "2025R/HB 1916": [979, "4/22/25"],
  "2025R/HB 1142": [859, "4/17/25"],
  "2025R/HB 1365": [938, "4/21/25"],
  "2025R/SB 223": [400, "3/25/25"],
  "2025R/SB 433": [573, "4/14/25"],
  "2025R/HB 1060": [134, "2/25/25"],
  "2025R/HB 1706": [829, "4/17/25"],
};

// Official Senate roll-call name -> active profiled Arkansas PolitiDex profile.
const SENATE_NAMES = {
  "Stone": "stone_ar", "Crowell": "crowell_ar", "Hickey": "hickey_ar", "Rice": "rice_ar", "M. McKee": "mckee_ar",
  "A. Clark": "clark_ar", "S. Flowers": "flowers_ar", "R. Murdock": "murdock_ar", "Caldwell": "caldwell_ar",
  "Hill": "hill_ar", "J. Scott": "scott_ar", "J. English": "english_ar", "C. Tucker": "tucker_ar",
  "K. Hammer": "hammer_ar", "M. Johnson": "mark_johnson_ar", "D. Wallace": "wallace_ar", "D. Sullivan": "sullivan_ar",
  "B. Johnson": "blake_johnson", "J. Payton": "payton_ar", "Flippo": "flippo_ar", "Irvin": "irvin_ar",
  "B. Davis": "davis_ar", "Simon": "simon_ar", "J. Boyd": "boyd_ar", "B. King": "king_ar", "J. Petty": "petty_ar",
  "G. Leding": "greg_leding", "C. Penzo": "penzo_ar", "J. Bryant": "bryant_ar", "Hester": "bart_hester",
  "J. Dotson": "dotson_ar", "Dees": "dees_ar",
};
const HOUSE_NAMES = {
  "Wooldridge": "wooldridge_ar", "Steimel": "steimel_ar", "Painter": "painter_ar", "Nazarenko": "nazarenko_ar",
  "McNair": "mcnair_ar", "Breaux": "breaux_ar", "B. McKenzie": "mckenzie_ar", "Gonzales Worthen": "gonzales_worthen_ar",
  "McAlindon": "mcalindon_ar", "R. Burkes": "rebecca_burkes_ar", "Duke": "duke_ar", "R. Scott Richardson": "scott_richardson_ar",
  "N. Burkes": "nick_burkes_ar", "John Carr": "john_carr_ar", "Underwood": "underwood_ar", "Torres": "torres_ar",
  "Lundstrum": "lundstrum_ar", "Unger": "unger_ar", "D. Garner": "garner_ar", "Clowney": "clowney_ar",
  "D. Whitaker": "whitaker_ar", "K. Moore": "kendra_moore_ar", "Hall": "hall_ar", "Puryear": "puryear_ar",
  "Eaton": "eaton_ar", "Walker": "walker_ar", "Schulz": "schulz_ar", "McClure": "mcclure_ar", "Cavenaugh": "cavenaugh_ar",
  "Gazaway": "gazaway_ar", "Ladyman": "ladyman_ar", "Milligan": "milligan_ar", "Joey Carr": "joey_carr_ar",
  "McGruder": "mcgruder_ar", "Rye": "rye_ar", "Hollowell": "hollowell_ar", "Tosh": "tosh_ar", "Long": "long_ar",
  "Pearce": "pearce_ar", "A. Brown": "alyssa_brown_ar", "S. Meeks": "meeks_ar", "Beck": "beck_ar",
  "Pilkington": "pilkington_ar", "Eubanks": "eubanks_ar", "L. Johnson": "lee_johnson_ar", "Rose": "rose_ar",
  "J. Richardson": "jay_richardson_ar", "Gramlich": "gramlich_ar", "Crawford": "crawford_ar", "Richmond": "richmond_ar",
  "Duffield": "duffield_ar", "Bentley": "bentley_ar", "M. Brown": "matt_brown_ar", "Magie": "magie_ar",
  "C. Cooper": "cooper_ar", "Eaves": "eaves_ar", "Wooten": "wooten_ar", "Lynch": "lynch_ar", "J. Moore": "jeremiah_moore_ar",
  "M. McElroy": "mcelroy_ar", "Barnett": "barnett_ar", "K. Ferguson": "ferguson_ar", "Barnes": "barnes_ar",
  "Perry": "perry_ar", "K. Brown": "karilyn_brown_ar", "Evans": "evans_ar", "Ray": "ray_ar", "Holladay": "holladay_ar",
  "Achor": "achor_ar", "Steele": "steele_ar", "A. Collins": "collins_ar", "McCullough": "mccullough_ar",
  "Hudson": "hudson_ar", "Springer": "springer_ar", "F. Allen": "allen_ar", "Brooks": "brooks_ar",
  "T. Shephard": "shephard_ar", "Ennett": "ennett_ar", "Hawk": "hawk_ar", "Furman": "furman_ar",
  "Childress": "childress_ar", "Warren": "warren_ar", "McGrew": "mcgrew_ar", "Maddox": "maddox_ar",
  "Vaught": "vaught_ar", "Henley": "henley_ar", "Gonzales": "gonzales_ar", "Womack": "womack_ar",
  "Cozart": "cozart_ar", "J. Mayberry": "mayberry_ar", "Holcomb": "holcomb_ar", "Wardlaw": "wardlaw_ar",
  "Beaty Jr.": "beaty_ar", "Barker": "barker_ar", "M. Shepherd": "shepherd_ar", "Andrews": "andrews_ar",
  "Jean": "jean_ar", "Dalby": "dalby_ar",
};
// Voters on these roll calls who are not active profiled Arkansas legislators.
const NON_ROSTER = {
  S: {
    "J. Dismang": { name: "Jonathan Dismang (SD 18)", kind: "former-member voter (SD 18 senator through the 2026 sessions; later resigned; SD 18 is not profiled)" },
    "Gilmore": { name: "Ben Gilmore (SD 1)", kind: "former-member voter (SD 1 senator through the 2026 sessions; later resigned; successor Harrell Wilson, wilson_ar)" },
    "F. Love": { name: "Fredrick J. Love (SD 15)", kind: "sitting senator not profiled as a legislator (SD 15; cmp-data.js has Fred Love only as a Governor Candidate)" },
    "G. Stubblefield": { name: "Gary Stubblefield (SD 26)", kind: "former-member voter (died in office; successor Brad Simon, simon_ar)" },
  },
  H: {
    "McCollum": { name: "Austin McCollum (HD 8)", kind: "former-member voter (HD 8 representative through the 2026 sessions; later resigned; successor Kara Armas, kara_armas_ar)" },
    "Wing": { name: "Carlton Wing (HD 70)", kind: "former-member voter (resigned; successor Alex Holladay, holladay_ar)" },
    "S. Berry": { name: "Stan Berry (HD 44)", kind: "former-member voter (died in office; successor Bill Teeter, teeter_ar)" },
  },
};
const UNPROFILED_SEATS = [
  { seat: "SD 15", note: "Fredrick J. Love held SD 15 through every Senate roll call in this set. cmp-data.js lists Fred Love only as a Governor Candidate, so his SD 15 votes are logged as an unprofiled sitting senator." },
  { seat: "SD 18", note: "Jonathan Dismang held SD 18 through every Senate roll call in this set and later resigned. SD 18 is not profiled in cmp-data.js." },
];

const PASS_ACTION = /^Read the third time and passed/i;
const PROCEDURAL = /EMERGENCY CLAUSE|EXPUNG|RECONSIDER|ROLL CALL REQUESTED|RE-REFERRED/i;
const pad = (n) => String(n).padStart(2, "0");
const iso = (s) => { const [m, d, y] = s.split(" ")[0].split("/").map(Number); return y + "-" + pad(m) + "-" + pad(d); };
const stamp = (s) => { const [mdy, time, ap] = s.split(" "); const [m, d, y] = mdy.split("/").map(Number); let [hh, mm, ss] = time.split(":").map(Number); if (ap === "PM" && hh !== 12) hh += 12; if (ap === "AM" && hh === 12) hh = 0; return ((y * 10000 + m * 100 + d) * 1000000) + hh * 10000 + mm * 100 + ss; };
const slug = (bill) => bill.replace(/\s+/g, "");
const isLopsided = (y, n) => (y + n <= 0 ? true : Math.min(y, n) / (y + n) < LOPSIDED_BELOW);
const longDate = (s) => { const [m, d, y] = s.split("/").map(Number); return MONTHS[m] + " " + d + ", " + (y < 100 ? 2000 + y : y); };

function loadActiveArRoster() {
  const sb = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), sb);
  const cmp = sb.window.CMP_DATA || {};
  const senate = [], house = [];
  for (const [id, v] of Object.entries(cmp)) {
    if (!v || v.state !== "Arkansas" || v.former || v.status === "former") continue;
    const off = String(v.office || "");
    const district = Number(String(v.district || "").replace(/\D+/g, ""));
    if (/^Arkansas State Senator$/i.test(off)) senate.push({ id, chamber: "S", name: v.name, district });
    else if (/^Arkansas State Representative$/i.test(off)) house.push({ id, chamber: "H", name: v.name, district });
  }
  return { senate, house };
}

function main() {
  const floors = Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(FLOORS, "utf8"))).map(([k, v]) => [k.replace(/\/([HS]B)(\d+)$/, "/$1 $2"), v]));
  const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-arkansas-bills.json"), "utf8"));
  const { senate, house } = loadActiveArRoster();
  if (senate.length !== 33 || house.length !== 100) throw new Error("Roster " + senate.length + " S / " + house.length + " H");
  const rosterIds = { S: new Map(senate.map((p) => [p.id, p])), H: new Map(house.map((p) => [p.id, p])) };
  for (const [table, ch] of [[SENATE_NAMES, "S"], [HOUSE_NAMES, "H"]]) {
    for (const id of Object.values(table)) if (!rosterIds[ch].has(id)) throw new Error("Name table id not on active roster: " + id);
  }
  const billByRef = new Map(billsFile.bills.map((b) => [b.session + "/" + b.bill, b]));

  const billsMeta = {}, actVerification = [];
  for (const b of billsFile.bills) {
    const ref = b.session + "/" + b.bill;
    if (b.sourceUrl !== BILL_URL + slug(b.bill) + "&ddBienniumSession=2025%2F" + b.session) throw new Error("sourceUrl " + ref);
    const f = floors[ref];
    if (!f) throw new Error("No floor data " + ref);
    const [act, approved] = ACTS[ref] || [];
    if (f.act !== act) throw new Error("Act index mismatch " + ref);
    const suffix = b.session === "2025R" ? "Act " + act + " of 2025" : "Act " + act + " of 2026, First Extraordinary Session";
    if (b.outcome !== "Enacted (signed by Governor " + longDate(approved) + "; " + suffix + ")") throw new Error("outcome " + ref + " " + b.outcome);
    if (!String(f.status || "").includes("is now Act " + act)) throw new Error("Bill status Act mismatch " + ref);
    if (slug(f.bill) !== slug(b.bill)) throw new Error("Bill mismatch " + ref);
    actVerification.push({ bill: b.bill, session: b.session, act: "Act " + act, actPdfApproved: approved, billPageActDate: f.actDate });
    billsMeta[b.session + "|" + b.bill] = { title: b.title, officialTitle: b.officialTitle, session: b.session, billNum: b.bill, outcome: b.outcome, sourceUrl: b.sourceUrl };
  }

  const rollsOut = [], rollVerification = [];
  const matched = { S: new Set(), H: new Set() };
  const nonRoster = { S: new Map(), H: new Map() };
  const unrecognizedNames = [], ambiguousNames = [];
  let totalChamberVoteRows = 0, matchedActiveVoteRows = 0, lopsidedRollsSkipped = 0;
  const seenSel = new Set();

  for (const [ref, ch, rcs, expected] of SELECTED) {
    const b = billByRef.get(ref);
    if (!b) throw new Error("Selected bill not curated: " + ref);
    if (seenSel.has(ref + ch)) throw new Error("Duplicate selection " + ref + ch);
    seenSel.add(ref + ch);
    const f = floors[ref];
    const cands = f.rolls.filter((x) => x.chamber === ch && x.rcs === rcs);
    if (cands.length !== 1) throw new Error("Selection not unique " + ref + " " + ch + " rcs " + rcs);
    const rc = cands[0];
    if (!PASS_ACTION.test(rc.action)) throw new Error("Not a passing roll call " + ref + ch + " " + rc.action);
    if (PROCEDURAL.test(rc.action)) throw new Error("Procedural motion selected " + ref + ch);
    if (!rc.voteHead.startsWith(ch === "S" ? "Senate Vote" : "House Vote")) throw new Error("Vote page chamber mismatch " + ref + ch);
    // The selected roll call must be the chamber's latest substantive passing floor roll call.
    const later = f.rolls.filter((x) => x.chamber === ch && x.rcs !== rcs && PASS_ACTION.test(x.action) && !PROCEDURAL.test(x.action) && stamp(x.historyDate) > stamp(rc.historyDate));
    if (later.length) throw new Error("Later passing floor roll call exists " + ref + ch);

    const c = rc.counts, g = rc.groups;
    const yeas = c.Yeas || 0, nays = c.Nays || 0;
    const other = (c["Non Voting"] || 0) + (c.Present || 0) + (c.Excused || 0);
    if (yeas !== expected[0] || nays !== expected[1]) throw new Error("Expected tally differs " + ref + ch);
    const lists = { Y: g.Yeas || [], N: g.Nays || [], A: [...(g["Non Voting"] || []), ...(g.Present || []), ...(g.Excused || [])] };
    const recomputed = [lists.Y.length, lists.N.length, lists.A.length];
    const all = [...lists.Y, ...lists.N, ...lists.A];
    const verified = recomputed[0] === yeas && recomputed[1] === nays && recomputed[2] === other &&
      all.length === new Set(all).size && Object.keys(c).every((k) => ["Yeas", "Nays", "Non Voting", "Present", "Excused"].includes(k)) &&
      (ch === "S" ? all.length === 35 : all.length >= 99 && all.length <= 100);
    if (!verified) throw new Error("Tally mismatch " + ref + ch + " official " + [yeas, nays, other] + " recomputed " + recomputed + " rows " + all.length);
    const lopsided = isLopsided(yeas, nays);
    const date = iso(rc.historyDate);
    const votesUrl = VOTE_URL + slug(b.bill) + "&rcs=" + rcs + "&chamber=" + (ch === "S" ? "Senate" : "House") + "&ddBienniumSession=2025%2F" + b.session;
    if (rc.url !== votesUrl) throw new Error("Vote URL mismatch " + ref + ch);
    rollVerification.push({
      bill: b.bill, session: b.session, chamber: ch, date, motion: rc.action.replace(/\.$/, ""), rcs,
      act: "Act " + ACTS[ref][0], votesUrl,
      officialTally: { yeas, nays, nonVoting: c["Non Voting"] || 0, present: c.Present || 0, excused: c.Excused || 0 },
      officialTallyTriple: [yeas, nays, other], recomputedTally: recomputed, memberRows: all.length,
      lopsided, verified,
    });
    if (lopsided) { lopsidedRollsSkipped++; continue; }

    const table = ch === "S" ? SENATE_NAMES : HOUSE_NAMES;
    const voteMap = {};
    for (const code of ["Y", "N", "A"]) {
      for (const name of lists[code]) {
        totalChamberVoteRows++;
        const id = table[name];
        if (id) {
          if (!rosterIds[ch].has(id)) { unrecognizedNames.push({ bill: b.bill, chamber: ch, name, id }); continue; }
          if (voteMap[id]) ambiguousNames.push({ bill: b.bill, chamber: ch, id, name });
          voteMap[id] = code;
          matchedActiveVoteRows++;
          matched[ch].add(id);
          continue;
        }
        const nr = NON_ROSTER[ch][name];
        if (nr) {
          const prev = nonRoster[ch].get(nr.name) || { name: nr.name, kind: nr.kind, votes: 0 };
          prev.votes++;
          nonRoster[ch].set(nr.name, prev);
          continue;
        }
        unrecognizedNames.push({ bill: b.bill, chamber: ch, name });
      }
    }
    rollsOut.push({
      b: b.bill, s: b.session, c: ch, d: date,
      vk: slug(b.bill) + "_" + date.replace(/-/g, "") + "_" + ch + "_rcs" + rcs,
      m: rc.action.replace(/\.$/, ""), r: "Passed", t: [yeas, nays, other], u: votesUrl,
      v: Object.fromEntries(Object.entries(voteMap).sort((a, z) => a[0].localeCompare(z[0]))),
    });
  }
  if (seenSel.size !== billsFile.bills.length * 2) throw new Error("Expected 2 roll calls per curated bill");
  if (unrecognizedNames.length || ambiguousNames.length) throw new Error("Name matching problems: " + JSON.stringify({ unrecognizedNames, ambiguousNames }));

  const SOURCE = "Arkansas General Assembly official bill detail pages and Senate and House floor roll-call vote pages (arkleg.state.ar.us) for the 95th General Assembly; Act numbers and approval dates confirmed from the official Act PDFs";
  const votesOut = {
    state: "AR", stateName: "Arkansas", legislature: "Arkansas General Assembly", session: SESSION_LABEL, source: SOURCE,
    bills: billsMeta, rolls: rollsOut,
  };

  const listNon = (mp) => [...mp.values()].sort((a, b) => a.name.localeCompare(b.name));
  const unmatchedSenate = senate.filter((s) => !matched.S.has(s.id)).map((s) => s.id);
  const unmatchedHouse = house.filter((h) => !matched.H.has(h.id)).map((h) => h.id);
  const profiledVotes = {};
  for (const p of [...senate, ...house]) {
    const rows = rollsOut.filter((r) => Object.prototype.hasOwnProperty.call(r.v, p.id));
    profiledVotes[p.id] = { name: p.name, district: (p.chamber === "S" ? "SD " : "HD ") + p.district, rollCalls: rows.length, yes: rows.filter((r) => r.v[p.id] === "Y").length, no: rows.filter((r) => r.v[p.id] === "N").length, notVoting: rows.filter((r) => r.v[p.id] === "A").length };
  }
  const auditOut = {
    state: "AR", stateName: "Arkansas", legislature: "Arkansas General Assembly", session: SESSION_LABEL,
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
      matchedActiveVoteRows,
      activeSenateRoster: senate.length,
      matchedActiveSenators: matched.S.size,
      activeHouseRoster: house.length,
      matchedActiveHouse: matched.H.size,
      activeProfiledLegislators: senate.length + house.length,
      matchedActiveProfiledLegislators: matched.S.size + matched.H.size,
      unprofiledSeats: UNPROFILED_SEATS.length,
      nonRosterSenateVoters: nonRoster.S.size,
      nonRosterHouseVoters: nonRoster.H.size,
    },
    unmatchedActiveRoster: { senate: unmatchedSenate, house: unmatchedHouse },
    profiledLegislators: profiledVotes,
    actVerification: {
      note: "Each curated bill's Act number and bill number were checked against the official Arkansas General Assembly Acts index (arkleg.state.ar.us/Acts/SearchByRange) and the official Act PDF, and the approval date in each outcome matches the APPROVED line printed on the Act PDF. The 2026 Fiscal Session enacted no contested Act (its only non-appropriation Act, HB 1103 homestead property tax credit, passed 34-0 and 94-0), so the 2026 contested Act comes from the 2026 First Extraordinary Session.",
      acts: actVerification,
    },
    succession: {
      note: "Current profiled members who did not cast votes in this set because they took office after the votes: Harrell Wilson (wilson_ar, SD 1, succeeded Ben Gilmore), Brad Simon (simon_ar, SD 26, succeeded Gary Stubblefield), Kara Armas (kara_armas_ar, HD 8, succeeded Austin McCollum), Bill Teeter (teeter_ar, HD 44, succeeded Stan Berry). Their predecessors' votes are logged as former-member voters and are not assigned to the successors. Alex Holladay (holladay_ar, HD 70, succeeded Carlton Wing) voted on the 2026 First Extraordinary Session House roll call.",
    },
    unprofiledSeats: {
      note: "SD 15 and SD 18 are not profiled in cmp-data.js. Their holders' votes are logged as non-roster voters.",
      seats: UNPROFILED_SEATS,
    },
    nonRosterVoters: {
      note: "Voters on the selected official 95th General Assembly floor roll calls who are not active profiled Arkansas legislators in cmp-data.js.",
      senate: listNon(nonRoster.S),
      house: listNon(nonRoster.H),
    },
    rollSelectionNotes: [
      "SB 3 Senate (February 12, 2025 third reading, 24-6) and SB 207 Senate (February 26, 2025 third reading, 25-9) use the later Senate third reading after the Senate concurred in the House amendment, rather than the earlier January 29 / February 12, 2025 Senate passage.",
      "SB 437 Senate: the April 16, 2025 third reading after concurrence in House Amendment 1 (18-14) is used; the April 7, 2025 Senate passage (29-1) is earlier and lopsided.",
      "SB 591 Senate: the April 8, 2025 third reading failed (15-9) and was expunged; the April 9, 2025 passage (29-6) is used.",
      "HB 1365 House: the March 5, 2025 passage was expunged on March 19, 2025; the April 3, 2025 passage (60-24) is used.",
      "Emergency clause, expungement, and reconsideration motions are never selected.",
      "All 40 selected roll calls are contested (losing side at least 10% of yeas + nays), so none is skipped as lopsided.",
    ],
    rollVerification,
  };

  fs.writeFileSync(path.join(ROOT, "db/ar-legislature-votes.json"), JSON.stringify(votesOut, null, 2) + "\n");
  fs.writeFileSync(path.join(ROOT, "db/ar-legislature-audit.json"), JSON.stringify(auditOut, null, 2) + "\n");
  console.log("SUCCESS! Wrote db/ar-legislature-votes.json and db/ar-legislature-audit.json");
  console.log("Counts:", JSON.stringify(auditOut.counts, null, 2));
  console.log("allTalliesVerified:", auditOut.allTalliesVerified);
  console.log("unmatchedActiveRoster:", JSON.stringify(auditOut.unmatchedActiveRoster));
  console.log("nonRoster:", JSON.stringify([...auditOut.nonRosterVoters.senate, ...auditOut.nonRosterVoters.house].map((x) => x.name + " " + x.votes)));
}

try { main(); } catch (err) { console.error(err); process.exit(1); }
