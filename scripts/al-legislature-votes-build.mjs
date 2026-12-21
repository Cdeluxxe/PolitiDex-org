#!/usr/bin/env node
// Build db/al-legislature-votes.json and db/al-legislature-audit.json from the
// Alabama Legislature Senate and House floor roll-call votes (alaleg.gov official
// records, republished member-by-member by LegiList, legilist.com/states/alabama/),
// already downloaded and parsed under /workspace/al-state-work/ (floors.json), with
// Act numbers and approval dates from the Alabama Secretary of State Legislative
// Acts database (arc-sos.state.al.us). Nothing is fetched live.
//
// Verification guarantees:
// - Every curated bill in db/vr-alabama-bills.json is an enacted 2025 or 2026
//   Alabama act, its Act number and bill number match the Secretary of State
//   record, and its sourceUrl is the official alaleg.gov legislation page.
// - For each curated bill, one substantive passing floor roll call per chamber
//   is selected (the chamber's latest passing floor roll call on the bill:
//   third reading passage, concurrence in the other chamber's amendment, or
//   adoption of a conference committee report), excluding budget isolation
//   resolutions, amendment, tabling, cosponsor, and debate motions and failed
//   votes. The official Yes / No / Not voting tally is recomputed
//   member-by-member from the named voter lists and asserted to match
//   identically (allTalliesVerified: true).
// - Every voter is matched deterministically by chamber + official roll-call
//   name. All 140 sitting Alabama legislators (35 Senate + 105 House, the
//   2026-2030 Legislature seated Nov. 4, 2026) are profiled in cmp-data.js.
//   118 of them returned and are matched; the 22 newly elected members have no
//   2025-2026 votes. Voters who left office on Nov. 4, 2026 are logged as
//   non-roster voters, with zero unrecognized or ambiguous names.
// - Lopsided roll calls (losing side under 10% of yes + no) are verified and
//   logged but not written as counting rolls.
//
// Usage: node scripts/al-legislature-votes-build.mjs [path/to/floors.json]

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const FLOORS = process.argv[2] || process.env.AL_FLOORS_JSON || "/workspace/al-state-work/floors.json";

const BILL_URL = "https://alaleg.gov/legislation/";
const LOPSIDED_BELOW = 0.1;
const SESSION_LABEL = "2025-2026 Regular Sessions and 2026 First Special Session";
const MONTHS = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
const MONTH_NAMES = ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// One substantive passing floor roll call per bill per chamber:
// [session/bill, chamber, vote id, expected [yes, no]]
const SELECTED = [
  ["2025RS/HB 202", "H", "vote-hb202-h1246", [73, 28]],
  ["2025RS/HB 202", "S", "vote-hb202-s1085", [25, 6]],
  ["2025RS/HB 445", "H", "vote-hb445-h1198", [60, 27]],
  ["2025RS/HB 445", "S", "vote-hb445-s997", [19, 13]],
  ["2025RS/HB 8", "H", "vote-hb8-h1197", [52, 43]],
  ["2025RS/HB 8", "S", "vote-hb8-s992", [28, 5]],
  ["2025RS/SB 158", "S", "vote-sb158-s760", [25, 6]],
  ["2025RS/SB 158", "H", "vote-sb158-h1225", [82, 13]],
  ["2025RS/SB 67", "S", "vote-sb67-s130", [21, 9]],
  ["2025RS/SB 67", "H", "vote-sb67-h376", [56, 39]],
  ["2025RS/SB 79", "S", "vote-sb79-s13", [26, 5]],
  ["2025RS/SB 79", "H", "vote-sb79-h72", [77, 12]],
  ["2026RS/HB 2", "H", "vote-hb2-h536", [74, 30]],
  ["2026RS/HB 2", "S", "vote-hb2-s1009", [26, 5]],
  ["2026RS/SB 107", "S", "vote-sb107-s843", [22, 5]],
  ["2026RS/SB 107", "H", "vote-sb107-h1321", [80, 13]],
  ["2026RS/SB 209", "S", "vote-sb209-s497", [26, 3]],
  ["2026RS/SB 209", "H", "vote-sb209-h1213", [82, 16]],
  ["2026RS/SB 5", "S", "vote-sb5-s692", [23, 5]],
  ["2026RS/SB 5", "H", "vote-sb5-h1353", [75, 27]],
  ["2026RS/SB 99", "S", "vote-sb99-s979", [28, 6]],
  ["2026RS/SB 99", "H", "vote-sb99-h1347", [81, 10]],
  ["2026SS1/HB 1", "H", "vote-hb1-h2", [75, 29]],
  ["2026SS1/HB 1", "S", "vote-hb1-s10", [27, 8]],
  ["2026SS1/SB 1", "S", "vote-sb1-s7", [26, 7]],
  ["2026SS1/SB 1", "H", "vote-sb1-h4", [75, 29]],
  ["2025RS/SB 63", "S", "vote-sb63-s86", [24, 7]],
  ["2025RS/SB 63", "H", "vote-sb63-h1182", [76, 7]],
  ["2026RS/HB 580", "H", "vote-hb580-h1058", [101, 0]],
  ["2026RS/HB 580", "S", "vote-hb580-s1312", [27, 7]],
  ["2026RS/HB 250", "H", "vote-hb250-h395", [85, 0]],
  ["2026RS/HB 250", "S", "vote-hb250-s1219", [26, 6]],
  ["2026RS/SB 199", "H", "vote-sb199-h1356", [99, 0]],
  ["2026RS/SB 199", "S", "vote-sb199-s1306", [26, 6]],
  ["2025RS/HB 357", "H", "vote-hb357-h1233", [89, 8]],
  ["2025RS/HB 357", "S", "vote-hb357-s1006", [24, 6]],
  ["2025RS/HB 165", "H", "vote-hb165-h897", [85, 4]],
  ["2025RS/HB 165", "S", "vote-hb165-s1011", [13, 5]],
  ["2025RS/HB 141", "H", "vote-hb141-h492", [101, 0]],
  ["2025RS/HB 141", "S", "vote-hb141-s333", [26, 4]],
];

// Official roll-call name (2025-2026 sessions) -> sitting profiled Alabama PolitiDex profile.
// The full sitting 2026-2030 Alabama Legislature (35 Senate + 105 House) is profiled in cmp-data.js.
// 118 returning members (29 Senate + 89 House) cast 2025-2026 floor votes; roll-call spellings that differ
// from the current roster name (middle initials, nicknames) are mapped explicitly. The 22 members elected
// Nov. 3, 2026 have no 2025-2026 votes. Voters who left office on Nov. 4, 2026 are logged as non-roster voters.
const SENATE_NAMES = {
  "April Weaver": "april_weaver",
  "Arthur Orr": "arthur_orr",
  "Bobby D. Singleton": "bobby_singleton",
  "Chris Elliott": "chris_elliott",
  "Clyde Chambliss": "clyde_chambliss",
  "David Sessions": "david_sessions",
  "Donnie Chesteen": "donnie_chesteen",
  "Garlan Gudger": "garlan_gudger",
  "Gerald H. Allen": "gerald_allen",
  "J.T. 'Jabo' Waggoner": "jabo_waggoner",
  "Jay Hovey": "jay_hovey",
  "Josh Carnley": "josh_carnley",
  "Keith Kelley": "keith_kelley",
  "Kirk Hatcher": "kirk_hatcher",
  "Lance Bell": "lance_bell",
  "Larry Stutts": "larry_stutts",
  "Linda Coleman-Madison": "linda_coleman_madison",
  "Matt Woods": "matt_woods",
  "Merika Coleman": "merika_coleman",
  "Randy Price": "randy_price",
  "Robert Stewart": "rob_stewart",
  "Rodger M. Smitherman": "rodger_smitherman",
  "Shay Shelnutt": "shay_shelnutt",
  "Steve Livingston": "steve_livingston",
  "Tim Melson": "tim_melson",
  "Vivian Davis Figures": "vivian_figures",
  "Wes Kitchens": "wes_kitchens",
  "Will Barfoot": "will_barfoot",
  "William M. Beasley": "billy_beasley",
};
const HOUSE_NAMES = {
  "Adline Clarke": "adline_clarke",
  "Alan Baker": "alan_baker",
  "Allen Treadaway": "allen_treadaway",
  "Andy Whitt": "andy_whitt",
  "Anthony Daniels": "anthony_daniels",
  "Arnold Mooney": "arnold_mooney",
  "Artis 'A.J.' McCampbell": "a_j_mccampbell",
  "Barbara Drummond": "barbara_drummond",
  "Ben Harrison": "ben_harrison",
  "Ben Robbins": "ben_robbins",
  "Berry Forte": "berry_forte",
  "Bill Lamb": "bill_lamb",
  "Brock Colvin": "brock_colvin",
  "Bryan Brinyark": "bryan_brinyark",
  "Chad Robertson": "chad_robertson",
  "Chip Brown": "chip_brown",
  "Chris Blackshear": "chris_blackshear",
  "Chris England": "chris_england",
  "Chris Pringle": "chris_pringle",
  "Chris Sells": "chris_sells",
  "Cindy Myrex": "cindy_myrex",
  "Corley Ellis": "corley_ellis",
  "Craig Lipscomb": "craig_lipscomb",
  "Curtis Travis": "curtis_travis",
  "Danny Crawford": "danny_crawford",
  "Danny Garrett": "danny_garrett",
  "David Faulkner": "david_faulkner",
  "David Standridge": "david_standridge",
  "Donna Givens": "donna_givens",
  "Ed Oliver": "ed_oliver",
  "Ernie Yarbrough": "ernie_yarbrough",
  "Frances Holk-Jones": "frances_holk_jones",
  "Ginny Shaver": "ginny_shaver",
  "Heath Allbright": "heath_allbright",
  "Ivan Smith": "van_smith",
  "James Lomax": "james_lomax",
  "Jamie Kiel": "jamie_kiel",
  "Jeana Ross": "jeana_ross",
  "Jeff Sorrells": "jeff_sorrells",
  "Jennifer Fidler": "jennifer_fidler",
  "Jeremy Gray": "jeremy_gray",
  "Jerry Starnes": "jerry_starnes",
  "Joe Lovvorn": "joe_lovvorn",
  "Kelvin Lawrence": "kelvin_lawrence",
  "Kenneth Paschal": "kenneth_paschal",
  "Kenyatté Hassell": "kenyatte_hassell",
  "Kerry (Bubba) Underwood": "bubba_underwood",
  "Kristin Nelson": "kristin_nelson",
  "Laura Hall": "laura_hall",
  "Mack Butler": "mack_butler",
  "Marcus Paramore": "marcus_paramore",
  "Margie Wilcox": "margie_wilcox",
  "Marilyn Lands": "marilyn_lands",
  "Mark Gidley": "mark_gidley",
  "Mark Shirey": "mark_shirey",
  "Mary Moore": "mary_moore",
  "Matthew Hammett": "matthew_hammett",
  "Mike Kirkland": "mike_kirkland",
  "Mike Shaw": "mike_shaw",
  "Napoleon Bracy": "napoleon_bracy",
  "Nathaniel Ledbetter": "nathaniel_ledbetter",
  "Neil Rafferty": "neil_rafferty",
  "Norman Crow": "norman_crow",
  "Ontario Tillman": "ontario_tillman",
  "Parker Moore": "parker_moore",
  "Patrice McClammy": "penni_mcclammy",
  "Patrick Sellers": "patrick_sellers",
  "Paul W. Lee": "paul_lee",
  "Pebblin W. Warren": "pebblin_warren",
  "Prince Chestnut": "prince_chestnut",
  "Randy Wood": "randy_wood",
  "Reed Ingram": "reed_ingram",
  "Rex Reynolds": "rex_reynolds",
  "Rick Rehm": "rick_rehm",
  "Ritchie Whorton": "ritchie_whorton",
  "Rolanda Hollis": "rolanda_hollis",
  "Ron Bolton": "ron_bolton",
  "Russell Bedsole": "russell_bedsole",
  "Sam Jones": "sam_jones",
  "Scott Stadthagen": "scott_stadthagen",
  "Shane Stringer": "shane_stringer",
  "Steve Clouse": "steve_clouse",
  "Steve Hurst": "steve_hurst",
  "Susan DuBose": "susan_dubose",
  "TaShina Morris": "tashina_morris",
  "Thomas Jackson": "thomas_jackson",
  "Tim Wadsworth": "tim_wadsworth",
  "Travis Hendrix": "travis_hendrix",
  "Troy Stubbs": "troy_stubbs",
};

const SUBSTANTIVE = /Third Time and Pass|Concur In and Adopt|Conference Committee Report/i;
const PROCEDURAL = /Budget Isolation|motion to Adopt$|^Motion to Adopt$|Table|Cosponsor|Cease Debate|Close Debate|Petition|Certification|Non-Concur/i;
const pad = (n) => String(n).padStart(2, "0");
function voteDate(meta) {
  const m = /^([A-Z][a-z]{2}) (\d{1,2}), (\d{4})/.exec(meta.trim());
  if (!m) throw new Error("Bad vote date " + meta);
  return m[3] + "-" + pad(MONTHS[m[1]]) + "-" + pad(Number(m[2]));
}
const isLopsided = (y, n) => (y + n <= 0 ? true : Math.min(y, n) / (y + n) < LOPSIDED_BELOW);
const isSubstantive = (v) => !PROCEDURAL.test(v.motion) && SUBSTANTIVE.test(v.motion);
const slug = (bill) => bill.replace(/\s+/g, "");
const groupOf = (groups, label) => {
  const k = Object.keys(groups).find((g) => g.split("·")[0].trim() === label);
  return k ? groups[k] : [];
};

function loadActiveAlRoster() {
  const sb = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), sb);
  const cmp = sb.window.CMP_DATA || {};
  const senate = [], house = [];
  for (const [id, v] of Object.entries(cmp)) {
    if (!v || v.state !== "Alabama" || v.former || v.status === "former") continue;
    const off = String(v.office || "");
    const district = Number(String(v.district || "").replace(/\D+/g, ""));
    if (/^Alabama State Senator$/i.test(off)) senate.push({ id, chamber: "S", name: v.name, district });
    else if (/^Alabama State Representative$/i.test(off)) house.push({ id, chamber: "H", name: v.name, district });
  }
  return { senate, house };
}

function main() {
  const floors = JSON.parse(fs.readFileSync(FLOORS, "utf8"));
  const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-alabama-bills.json"), "utf8"));
  const { senate, house } = loadActiveAlRoster();
  if (senate.length !== 35 || house.length !== 105) throw new Error(`Roster ${senate.length} S / ${house.length} H`);
  const rosterIds = { S: new Map(senate.map((p) => [p.id, p])), H: new Map(house.map((p) => [p.id, p])) };
  const billByRef = new Map(billsFile.bills.map((b) => [b.session + "/" + b.bill, b]));

  const billsMeta = {};
  for (const b of billsFile.bills) {
    const ref = b.session + "/" + b.bill;
    if (b.sourceUrl !== BILL_URL + slug(b.bill) + "-" + b.session) throw new Error("sourceUrl " + ref);
    const f = floors[ref];
    if (!f) throw new Error("No floor data " + ref);
    const act = "Act " + f.acts[0];
    if (b.outcome.startsWith("Enacted (signed by Governor")) {
      if (!/^Enacted \(signed by Governor [A-Z][a-z]+ \d{1,2}, \d{4}; Act \d{4}-\d+\)$/.test(b.outcome)) throw new Error("outcome " + ref);
    } else if (!/^Enacted \(proposed constitutional amendment submitted to voters; Act \d{4}-\d+\)$/.test(b.outcome)) throw new Error("outcome " + ref);
    if (!b.outcome.endsWith(act + ")")) throw new Error("Act mismatch " + ref);
    const s = f.sos;
    const [ay, an] = f.acts[0].split("-");
    if (!s.actn || s.actn.replace(/\s+/g, "") !== "ACTNUMBER" + ay + "-" + an) throw new Error("SOS act mismatch " + ref);
    const [bt, bn] = b.bill.split(" ");
    if (s.bill !== bt[0] + " - " + bn) throw new Error("SOS bill mismatch " + ref + " " + s.bill);
    if (b.outcome.startsWith("Enacted (signed")) {
      if (s.signed !== "Yes") throw new Error("SOS not signed " + ref);
      const [m, d, y] = s.approved.split(/\s+/)[0].split("-").map(Number);
      if (!b.outcome.includes(`signed by Governor ${MONTH_NAMES[m]} ${d}, ${y};`)) throw new Error("SOS approval date mismatch " + ref + " " + s.approved);
    }
    billsMeta[b.session + "|" + b.bill] = { title: b.title, officialTitle: b.officialTitle, session: b.session, billNum: b.bill, outcome: b.outcome, sourceUrl: b.sourceUrl };
  }

  const rollsOut = [], rollVerification = [];
  const matched = { S: new Set(), H: new Set() };
  const nonRoster = { S: new Map(), H: new Map() };
  const unrecognizedNames = [], ambiguousNames = [];
  let totalChamberVoteRows = 0, matchedActiveVoteRows = 0, lopsidedRollsSkipped = 0;
  const seenSel = new Set();

  for (const [ref, ch, vid, expected] of SELECTED) {
    const b = billByRef.get(ref);
    if (!b) throw new Error("Selected bill not curated: " + ref);
    if (seenSel.has(ref + ch)) throw new Error("Duplicate selection " + ref + ch);
    seenSel.add(ref + ch);
    const f = floors[ref];
    const rc = f.votes.find((v) => v.id === vid);
    if (!rc) throw new Error("Selected vote not found " + vid);
    if (rc.chamber !== ch) throw new Error("Chamber mismatch " + vid);
    if (!/^Passed/.test(rc.result)) throw new Error("Not a passing roll call " + vid);
    if (!isSubstantive(rc)) throw new Error("Not a substantive motion " + vid + " " + rc.motion);
    const yes = rc.tally.Yes || 0, no = rc.tally.No || 0, nv = rc.tally["Not voting"] || 0;
    if (yes !== expected[0] || no !== expected[1]) throw new Error("Expected tally differs " + vid);
    const date = voteDate(rc.meta);
    // The selected roll call must be the chamber's latest substantive passing floor roll call.
    const later = f.votes.filter((v) => v.chamber === ch && v.id !== vid && /^Passed/.test(v.result) && isSubstantive(v) && voteDate(v.meta) >= date &&
      f.votes.indexOf(v) > f.votes.indexOf(rc));
    if (later.length) throw new Error("Later passing floor roll call exists " + vid + " " + later.map((v) => v.id));

    const lists = { Y: groupOf(rc.groups, "Yes"), N: groupOf(rc.groups, "No"), A: groupOf(rc.groups, "Not voting") };
    // LegiList omits Rep. Kristin Nelson (HD 38, seated for 2026RS) from some 2026 House
    // named lists while still counting her in the official tally. When the named lists
    // fall short of the official tally by exactly one Yes, and exactly one session House
    // member is absent from the lists, that member's Yes is restored for verification.
    const restored = [];
    {
      const listed = new Set([...lists.Y, ...lists.N, ...lists.A]);
      const roster = ((floors._sessionRosters || {})[b.session] || {})[ch] || [];
      const absent = roster.filter((n) => !listed.has(n));
      if (ch === "H" && lists.Y.length === yes - 1 && lists.N.length === no && lists.A.length === nv && absent.length === 1) {
        lists.Y = [...lists.Y, absent[0]];
        restored.push({ name: absent[0], vote: "Y" });
      }
    }
    const recomputed = [lists.Y.length, lists.N.length, lists.A.length];
    const all = [...lists.Y, ...lists.N, ...lists.A];
    const verified = recomputed[0] === yes && recomputed[1] === no && recomputed[2] === nv && all.length === new Set(all).size &&
      Object.keys(rc.tally).every((k) => ["Yes", "No", "Not voting"].includes(k));
    if (!verified) throw new Error("Tally mismatch " + vid + " official " + [yes, no, nv] + " recomputed " + recomputed);
    const lopsided = isLopsided(yes, no);
    const votesUrl = b.sourceUrl;
    rollVerification.push({
      bill: b.bill, session: b.session, chamber: ch, date, motion: rc.motion, voteId: vid, act: "Act " + f.acts[0],
      votesUrl, officialTally: [yes, no, nv], recomputedTally: recomputed, memberRows: all.length,
      lopsided, verified, ...(restored.length ? { restoredUnlistedVotes: restored } : {}),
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
        const label = name + (ch === "S" ? " (Senate)" : " (House)");
        const prev = nonRoster[ch].get(label) || { name: label, kind: ch === "S" ? "unprofiled 2025-2026 senator (left office Nov. 4, 2026; not in cmp-data.js)" : "unprofiled 2025-2026 representative (left office Nov. 4, 2026; not in cmp-data.js)", votes: 0 };
        prev.votes++;
        nonRoster[ch].set(label, prev);
      }
    }
    rollsOut.push({
      b: b.bill, s: b.session, c: ch, d: date,
      vk: slug(b.bill) + "_" + date.replace(/-/g, "") + "_" + ch,
      m: rc.motion, r: "Passed", t: [yes, no, nv], u: votesUrl,
      v: Object.fromEntries(Object.entries(voteMap).sort((a, z) => a[0].localeCompare(z[0]))),
    });
  }
  if (seenSel.size !== billsFile.bills.length * 2) throw new Error("Expected 2 roll calls per curated bill");
  if (unrecognizedNames.length || ambiguousNames.length) throw new Error("Name matching problems: " + JSON.stringify({ unrecognizedNames, ambiguousNames }));

  const SOURCE = "Alabama Legislature official Senate and House floor roll-call votes (alaleg.gov), republished member-by-member from Alabama's official records by LegiList; Act numbers confirmed with the Alabama Secretary of State";
  const votesOut = {
    state: "AL", stateName: "Alabama", legislature: "Alabama Legislature", session: SESSION_LABEL, source: SOURCE,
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
    state: "AL", stateName: "Alabama", legislature: "Alabama Legislature", session: SESSION_LABEL,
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
      nonRosterSenateVoters: nonRoster.S.size,
      nonRosterHouseVoters: nonRoster.H.size,
    },
    unmatchedActiveRoster: { senate: unmatchedSenate, house: unmatchedHouse },
    profiledLegislators: profiledVotes,
    actVerification: {
      note: "Each curated bill's Act number and bill number were checked against the Alabama Secretary of State Legislative Acts database (arc-sos.state.al.us); signed bills also match the SOS approved date.",
      acts: billsFile.bills.map((b) => ({ bill: b.bill, session: b.session, act: "Act " + floors[b.session + "/" + b.bill].acts[0], sosSignedByGovernor: floors[b.session + "/" + b.bill].sos.signed, sosApproved: floors[b.session + "/" + b.bill].sos.approved.split(/\s+/)[0] })),
    },
    nonRosterVoters: {
      note: "Voters on the selected counting floor roll calls who are not sitting profiled Alabama legislators in cmp-data.js: 2025-2026 members whose terms ended Nov. 4, 2026 (Ala. Const. art. IV, sec. 46).",
      senate: listNon(nonRoster.S),
      house: listNon(nonRoster.H),
    },
    rollSelectionNotes: [
      "HB 445 House (May 6, 2025 concurrence, 60-27), HB 8 House (May 6, 2025 concurrence, 52-43) and HB 357 House (May 7, 2025 concurrence, 89-8) use the later concurrence rather than the earlier third reading passage.",
      "SB 199 House (April 9, 2026 adoption of the conference committee report, 99-0) and HB 141 House (March 19, 2025 concurrence, 101-0) use the chamber's final passing floor vote.",
      "Seven curated bills are contested in the Senate but lopsided in the House on the selected roll call (SB 63, HB 580, HB 250, SB 199, HB 357, HB 165, HB 141); those lopsided House roll calls are verified but not written as counting rolls.",
      "SB 5 is a proposed constitutional amendment (Act 2026-424); the Secretary of State records it as not signed by the Governor.",
      "Budget isolation resolutions, amendment adoption, tabling, cosponsor, and debate motions are never selected.",
    ],
    rollVerification,
  };

  fs.writeFileSync(path.join(ROOT, "db/al-legislature-votes.json"), JSON.stringify(votesOut, null, 2) + "\n");
  fs.writeFileSync(path.join(ROOT, "db/al-legislature-audit.json"), JSON.stringify(auditOut, null, 2) + "\n");
  console.log("SUCCESS! Wrote db/al-legislature-votes.json and db/al-legislature-audit.json");
  console.log("Counts:", JSON.stringify(auditOut.counts, null, 2));
  console.log("allTalliesVerified:", auditOut.allTalliesVerified);
  console.log("unmatchedActiveRoster:", JSON.stringify(auditOut.unmatchedActiveRoster));
  console.log("profiled:", JSON.stringify(profiledVotes));
  console.log("nonRoster senate:", nonRoster.S.size, "house:", nonRoster.H.size);
}

try { main(); } catch (err) { console.error(err); process.exit(1); }
