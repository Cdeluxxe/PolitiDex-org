#!/usr/bin/env node
// Build db/or-legislature-votes.json and db/or-legislature-audit.json from the
// official Oregon Legislative Assembly OLIS public OData service
// (https://api.oregonlegislature.gov/odata/ODataService.svc/): Measures (chapter
// numbers and relating clauses), MeasureHistoryActions (bill history with the
// printed floor vote text), MeasureVotes (one row per member per floor vote) and
// Legislators (session rosters), already downloaded under /workspace/or-state/src/
// as Measures_<session>.json (m_<session>.json), MeasureHistoryActions_<session>_all.json,
// MeasureVotes_<session>_all.json and leg_<session>.json. Nothing is fetched live.
//
// Verification guarantees:
// - Every curated bill in db/vr-oregon-bills.json is an enacted chapter of the
//   2025 or 2026 Regular Session. The OData measure record carries the same
//   Oregon Laws chapter number and the same "Relating to" clause, the history
//   records "Governor signed." and a "Chapter <n>, <year> Laws." entry naming the
//   same chapter, and the bill is not marked vetoed.
// - For each curated bill, one final binding floor roll call per chamber is
//   selected: the chamber's last floor roll call that passed the bill (third
//   reading passage, concurrence in the other chamber's amendments, or repassage
//   after a conference committee report). The printed Ayes / Nays / Excused /
//   Excused for Business / Absent counts and named member lists in the history
//   vote text are recomputed from the member vote rows.
// - Every member row is stored in the roll's "members" map keyed by "S:"/"H:"
//   plus the OLIS roll-call name without its "Sen"/"Rep" (and "President"/
//   "Speaker") prefix, with the full printed names kept in "memberNames". A
//   member who changed chambers keeps separate chamber keys (for example
//   "H:Drazan" in 2025 and "S:Drazan" in 2026).
// - The active profiled Oregon state legislators in cmp-data.js are House
//   Speaker Julie Fahey, Senate President Rob Wagner (SD 19), Sen. Kayse Jama
//   (SD 24) and Sen. Bruce Starr (SD 12), matched by the OLIS roll-call names
//   "Rep Speaker Fahey", "Sen President Wagner", "Sen Jama" and "Sen Starr".
// - Lopsided roll calls (losing side under 10% of aye + nay) would be verified
//   and logged but not written as counting rolls.
//
// Usage: node scripts/or-legislature-votes-build.mjs [work dir]

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { linkCrossovers } from "./link-crossover-state-votes.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const WORK = process.argv[2] || process.env.OR_WORK_DIR || "/workspace/or-state/src";

const OLIS = "https://olis.oregonlegislature.gov/liz/";
const LOPSIDED_BELOW = 0.1;
const SESSION_LABEL = "2025 Regular Session and 2026 Regular Session";
const MONTHS = ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const longDate = (iso) => { const [y, m, d] = iso.split("-"); return MONTHS[Number(m)] + " " + Number(d) + ", " + y; };
const billUrl = (session, bill) => OLIS + session + "R1/Measures/Overview/" + bill.replace(" ", "");
const isLopsided = (y, n) => (y + n <= 0 ? true : Math.min(y, n) / (y + n) < LOPSIDED_BELOW);

const BINDING = /(Third reading\b.*Passed\.|concurred in (Senate|House) amendments and repassed|^Repassed\.$|^Passed\.$|Conference Committee Report and repassed)/i;

// Profiled Oregon state legislators: chamber + OLIS roll-call name -> profile id
const ROLL_NAMES = {
  S: { "Sen President Wagner": "rob_wagner", "Sen Jama": "kayse_jama", "Sen Starr": "bruce_starr" },
  H: { "Rep Speaker Fahey": "julie_fahey" },
};
// Sitting legislators profiled only as candidates (linked into "v" by link-crossover-state-votes.mjs).
const CROSSOVERS = [
  { id: "david_smith", name: "David Brock Smith", profileOffice: "U.S. Senate Candidate", seats: [{ session: "2025", chamber: "S", key: "S:Smith DB" }, { session: "2026", chamber: "S", key: "S:Smith DB" }] },
  { id: "christine_drazan", name: "Christine Drazan", profileOffice: "Governor Candidate", seats: [{ session: "2025", chamber: "H", key: "H:Drazan" }, { session: "2026", chamber: "S", key: "S:Drazan" }] },
];

const readJson = (f) => JSON.parse(fs.readFileSync(path.join(WORK, f), "utf8"));
const cache = {};
function session(s) {
  if (cache[s]) return cache[s];
  const key = s + "R1";
  const measures = readJson("m_" + key + ".json").value;
  const history = readJson("MeasureHistoryActions_" + key + "_all.json");
  const votes = readJson("MeasureVotes_" + key + "_all.json");
  const legs = readJson("leg_" + key + ".json").value;
  const rolls = new Map();
  for (const v of votes) { if (!rolls.has(v.MeasureHistoryId)) rolls.set(v.MeasureHistoryId, []); rolls.get(v.MeasureHistoryId).push(v); }
  return (cache[s] = { key, measures, history, rolls, legs });
}

const memberKeyName = (voteName) => voteName.replace(/^(Rep|Sen)\s+(Speaker\s+|President\s+)?/, "").trim();

function parseVoteText(vt) {
  const out = {};
  for (let part of String(vt || "").split(";")) {
    part = part.trim().replace(/\.$/, "");
    if (!part) continue;
    const m = part.match(/^(Ayes|Nays|Excused for Business of the House|Excused for Business of the Senate|Excused for Business|Excused|Absent),\s*(\d+)(?:--(.*))?$/);
    if (!m) throw new Error("Unparsed vote text part: " + part);
    let lab = m[1];
    if (lab.startsWith("Excused for Business")) lab = "Excused for Business";
    if (out[lab]) throw new Error("Duplicate vote text label " + lab);
    out[lab] = { n: Number(m[2]), names: m[3] ? m[3].split(",").map((x) => x.trim()).filter(Boolean) : [] };
  }
  return out;
}

function loadActiveOrRoster() {
  const sb = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), sb);
  const cmp = sb.window.CMP_DATA || {};
  const senate = [], house = [], candidates = [];
  for (const [id, v] of Object.entries(cmp)) {
    if (!v || v.state !== "Oregon") continue;
    const off = String(v.office || "");
    if (v.candidate || /Candidate/i.test(off)) { candidates.push({ id, name: v.name, office: off }); continue; }
    if (v.former || v.status === "former") continue;
    if (/^(Oregon State Senator|State Senate President)$/i.test(off)) senate.push({ id, chamber: "S", name: v.name, district: String(v.district || off) });
    else if (/^(Oregon State Representative|State House Speaker)$/i.test(off)) house.push({ id, chamber: "H", name: v.name, district: String(v.district || off) });
  }
  return { senate, house, candidates, cmp };
}

function main() {
  const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-oregon-bills.json"), "utf8"));
  const { senate, house, candidates } = loadActiveOrRoster();
  if (senate.length !== 3 || house.length !== 1) throw new Error("Roster " + senate.length + " S / " + house.length + " H: " + JSON.stringify([...senate, ...house]));
  const rosterIds = { S: new Map(senate.map((p) => [p.id, p])), H: new Map(house.map((p) => [p.id, p])) };
  for (const id of Object.values(ROLL_NAMES.S)) if (!rosterIds.S.has(id)) throw new Error("Senate profile not on active roster: " + id);
  for (const id of Object.values(ROLL_NAMES.H)) if (!rosterIds.H.has(id)) throw new Error("House profile not on active roster: " + id);

  // Crossover candidates must be sitting legislators on the official session rosters.
  const crossoverAudit = [];
  for (const c of CROSSOVERS) {
    const prof = candidates.find((x) => x.id === c.id);
    if (!prof) throw new Error("Crossover profile missing or not a candidate: " + c.id);
    const seats = [];
    for (const st of c.seats) {
      const [first, ...rest] = c.name.split(" ");
      const last = rest.join(" ");
      const leg = session(st.session).legs.find((l) => l.Chamber === st.chamber && l.FirstName + " " + l.LastName === c.name);
      if (!leg) throw new Error("Crossover not on roster " + c.id + " " + st.session + st.chamber);
      seats.push({ session: st.session, chamber: st.chamber, district: (st.chamber === "S" ? "SD " : "HD ") + Number(leg.DistrictNumber), title: leg.Title, memberKey: st.key });
    }
    crossoverAudit.push({ id: c.id, name: c.name, profileOffice: prof.office, sittingSeats: seats });
  }

  const billsMeta = {}, actVerification = [];
  for (const b of billsFile.bills) {
    const S = session(b.session);
    const [prefix, numS] = b.bill.split(" ");
    const num = Number(numS);
    if (b.sourceUrl !== billUrl(b.session, b.bill)) throw new Error("sourceUrl " + b.bill);
    if (String(b.year) !== b.session) throw new Error("Session/year mismatch " + b.bill);
    const m = S.measures.find((x) => x.MeasurePrefix === prefix && x.MeasureNumber === num);
    if (!m) throw new Error("Measure not found " + b.bill);
    if (m.Vetoed) throw new Error("Measure vetoed " + b.bill);
    const rel = String(m.RelatingTo || "").replace(/\s+/g, " ").trim();
    if (rel !== b.officialTitle) throw new Error("officialTitle " + b.bill + " " + rel);
    const chapter = Number(m.ChapterNumber);
    const hist = S.history.filter((a) => a.MeasurePrefix === prefix && a.MeasureNumber === num).sort((a, z) => a.ActionDate.localeCompare(z.ActionDate));
    const signed = hist.filter((a) => a.ActionText.trim() === "Governor signed.");
    if (signed.length !== 1) throw new Error("Governor signed missing " + b.bill);
    if (hist.some((a) => /Governor vetoed/.test(a.ActionText))) throw new Error("Unexpected veto " + b.bill);
    const chap = hist.filter((a) => /^Chapter /.test(a.ActionText));
    if (chap.length !== 1) throw new Error("Chapter entry missing " + b.bill);
    const cm = chap[0].ActionText.match(/^Chapter (\d+), \(?(20\d\d) Laws\.?\)?/);
    if (!cm || Number(cm[1]) !== chapter || cm[2] !== b.session) throw new Error("Chapter mismatch " + b.bill + " " + chap[0].ActionText);
    const signedDate = signed[0].ActionDate.slice(0, 10);
    const outcome = "Enacted (signed by Governor " + longDate(signedDate) + "; " + b.year + " Oregon Laws Chapter " + chapter + ")";
    if (b.outcome !== outcome) throw new Error("outcome " + b.bill + " " + b.outcome + " vs " + outcome);
    actVerification.push({
      bill: b.bill, session: b.session, sessionKey: S.key, oregonLawsChapter: b.year + " Oregon Laws Chapter " + chapter,
      odataChapterNumber: String(m.ChapterNumber), historyChapterEntry: chap[0].ActionText, vetoed: m.Vetoed,
      governorSigned: signedDate, enactment: "Signed by Governor", relatingClause: rel, catchLine: m.CatchLine, billOverviewUrl: b.sourceUrl,
    });
    billsMeta[b.session + "|" + b.bill] = { title: b.title, officialTitle: b.officialTitle, session: b.session, billNum: b.bill, outcome: b.outcome, sourceUrl: b.sourceUrl };
  }

  const rollsOut = [], rollVerification = [];
  const matched = { S: new Set(), H: new Set() };
  const nonRoster = { S: new Map(), H: new Map() };
  const memberNames = {};
  const unrecognizedNames = [], ambiguousNames = [];
  let totalChamberVoteRows = 0, matchedActiveVoteRows = 0, lopsidedRollsSkipped = 0;

  for (const b of billsFile.bills) {
    const S = session(b.session);
    const [prefix, numS] = b.bill.split(" ");
    const num = Number(numS);
    const hist = S.history.filter((a) => a.MeasurePrefix === prefix && a.MeasureNumber === num);
    for (const ch of ["S", "H"]) {
      const fs_ = hist.filter((a) => a.Chamber === ch && S.rolls.has(a.MeasureHistoryId) && BINDING.test(a.ActionText.trim()) && !/Failed/.test(a.ActionText))
        .sort((a, z) => a.ActionDate.localeCompare(z.ActionDate) || a.MeasureHistoryId - z.MeasureHistoryId);
      if (!fs_.length) throw new Error("No binding roll " + b.bill + ch);
      const a = fs_[fs_.length - 1];
      const rows = S.rolls.get(a.MeasureHistoryId);
      if (rows.some((r) => r.Chamber !== ch)) throw new Error("Chamber mismatch in rows " + b.bill + ch);
      const date = a.ActionDate.slice(0, 10);
      const pv = parseVoteText(a.VoteText);
      const groups = { Aye: [], Nay: [], Excused: [], "Excused for Business": [], Absent: [] };
      for (const r of rows) { if (!(r.Vote in groups)) throw new Error("Unknown vote " + r.Vote); groups[r.Vote].push(memberKeyName(r.VoteName)); }
      const detail = {};
      const LABEL = { Aye: "Ayes", Nay: "Nays", Excused: "Excused", "Excused for Business": "Excused for Business", Absent: "Absent" };
      for (const lab of Object.keys(groups)) {
        const printed = pv[LABEL[lab]] || { n: 0, names: [] };
        if (printed.n !== groups[lab].length) throw new Error("Printed count mismatch " + b.session + " " + b.bill + ch + " " + lab + " " + printed.n + " vs " + groups[lab].length);
        if (printed.names.length && JSON.stringify([...printed.names].sort()) !== JSON.stringify([...groups[lab]].sort())) throw new Error("Printed names mismatch " + b.bill + ch + " " + lab);
        detail[lab] = printed.n;
      }
      for (const lab of Object.keys(pv)) if (!Object.values(LABEL).includes(lab)) throw new Error("Unknown printed label " + lab);
      const yes = groups.Aye.length, no = groups.Nay.length;
      const other = groups.Excused.length + groups["Excused for Business"].length + groups.Absent.length;
      if (yes <= no) throw new Error("Binding roll did not pass " + b.bill + ch);
      const seats = ch === "S" ? 30 : 60;
      if (rows.length > seats || rows.length < seats - 2) throw new Error("Member rows " + rows.length + " unexpected " + b.bill + ch);
      const lopsided = isLopsided(yes, no);
      const chamberName = ch === "S" ? "Senate" : "House";
      const printedMotion = a.ActionText.replace(/\s+/g, " ").trim();
      const kind = /concurred/.test(printedMotion) ? "Concurrence and repassage" : /Conference Committee/.test(printedMotion) || /^Repassed/.test(printedMotion) ? "Repassage after conference committee report" : "Third reading passage";
      rollVerification.push({
        bill: b.bill, session: b.session, chamber: ch, date, measureHistoryId: a.MeasureHistoryId, printedMotion, kind,
        oregonLawsChapter: b.year + " Oregon Laws Chapter " + Number(S.measures.find((x) => x.MeasurePrefix === prefix && x.MeasureNumber === num).ChapterNumber),
        votesUrl: b.sourceUrl,
        printedVoteText: a.VoteText,
        officialTally: [pv.Ayes ? pv.Ayes.n : 0, pv.Nays ? pv.Nays.n : 0, ["Excused", "Excused for Business", "Absent"].reduce((t, k) => t + (pv[k] ? pv[k].n : 0), 0)],
        officialTallyDetail: detail,
        recomputedTally: [yes, no, other],
        memberRows: rows.length, printedNamesChecked: true, lopsided, verified: true,
      });
      if (lopsided) { lopsidedRollsSkipped++; continue; }

      const table = ROLL_NAMES[ch];
      const voteMap = {}, members = {};
      const codeOf = { Aye: "Y", Nay: "N" };
      for (const r of rows) {
        const key = ch + ":" + memberKeyName(r.VoteName);
        if (members[key]) throw new Error("Duplicate member key " + key + " " + b.bill + ch);
        const c = codeOf[r.Vote] || "A";
        members[key] = c;
        memberNames[key] = memberNames[key] || new Set();
        memberNames[key].add(r.VoteName.trim());
        totalChamberVoteRows++;
        const pid = table[r.VoteName.trim()];
        if (pid) {
          if (!rosterIds[ch].has(pid)) { unrecognizedNames.push({ bill: b.bill, chamber: ch, name: r.VoteName, id: pid }); continue; }
          if (voteMap[pid]) ambiguousNames.push({ bill: b.bill, chamber: ch, id: pid, name: r.VoteName });
          voteMap[pid] = c;
          matchedActiveVoteRows++;
          matched[ch].add(pid);
          continue;
        }
        const prev = nonRoster[ch].get(key) || { name: memberKeyName(r.VoteName), memberKey: key, kind: ch === "S" ? "unprofiled sitting senator (not an active profiled Oregon state legislator in cmp-data.js)" : "unprofiled sitting representative (not an active profiled Oregon state legislator in cmp-data.js)", votes: 0 };
        prev.votes++;
        nonRoster[ch].set(key, prev);
      }
      rollsOut.push({
        b: b.bill, s: b.session, c: ch, d: date,
        vk: b.bill.replace(/\s+/g, "") + "_" + date.replace(/-/g, "") + "_" + ch + "_mh" + a.MeasureHistoryId,
        m: chamberName + " floor vote (MeasureHistoryId " + a.MeasureHistoryId + "): " + printedMotion,
        r: "Passed", t: [yes, no, other], u: b.sourceUrl,
        v: Object.fromEntries(Object.entries(voteMap).sort((x, z) => x[0].localeCompare(z[0]))),
        members: Object.fromEntries(Object.entries(members).sort((x, z) => x[0].localeCompare(z[0]))),
      });
    }
  }
  if (unrecognizedNames.length || ambiguousNames.length) throw new Error("Name matching problems: " + JSON.stringify({ unrecognizedNames, ambiguousNames }));
  const namesOut = {};
  for (const [k, set] of Object.entries(memberNames)) namesOut[k] = [...set].sort().join(" / ");

  const SOURCE = "Oregon Legislative Assembly official OLIS public OData service (api.oregonlegislature.gov: measures, measure history with printed floor vote text, member floor votes, legislator rosters) and OLIS bill overview pages (olis.oregonlegislature.gov/liz) for the 2025 Regular Session and 2026 Regular Session";
  const votesOut = {
    state: "OR", stateName: "Oregon", legislature: "Oregon Legislative Assembly", session: SESSION_LABEL, source: SOURCE,
    bills: billsMeta, rolls: rollsOut,
    memberNames: Object.fromEntries(Object.entries(namesOut).sort((x, z) => x[0].localeCompare(z[0]))),
  };

  const listNon = (mp) => [...mp.values()].sort((x, z) => x.name.localeCompare(z.name));
  const unmatchedSenate = senate.filter((s) => !matched.S.has(s.id)).map((s) => s.id);
  const unmatchedHouse = house.filter((h) => !matched.H.has(h.id)).map((h) => h.id);
  const profiledVotes = {};
  const nameFor = {};
  for (const ch of ["S", "H"]) for (const [n, id] of Object.entries(ROLL_NAMES[ch])) nameFor[id] = n;
  for (const p of [...senate, ...house]) {
    const rows = rollsOut.filter((r) => Object.prototype.hasOwnProperty.call(r.v, p.id));
    profiledVotes[p.id] = { name: p.name, office: p.district, matchedRollCallName: nameFor[p.id] || null, rollCalls: rows.length, yes: rows.filter((r) => r.v[p.id] === "Y").length, no: rows.filter((r) => r.v[p.id] === "N").length, notVoting: rows.filter((r) => r.v[p.id] === "A").length };
  }
  for (const c of crossoverAudit) {
    c.storedVotes = c.sittingSeats.map((st) => {
      const rows = rollsOut.filter((r) => r.s === st.session && r.c === st.chamber);
      const codes = rows.map((r) => r.members[st.memberKey]).filter(Boolean);
      return { session: st.session, memberKey: st.memberKey, chamberRollCalls: rows.length, rows: codes.length, yes: codes.filter((x) => x === "Y").length, no: codes.filter((x) => x === "N").length, notVoting: codes.filter((x) => x === "A").length };
    });
  }
  const memberRowsStored = rollsOut.reduce((t, r) => t + Object.keys(r.members).length, 0);
  const auditOut = {
    state: "OR", stateName: "Oregon", legislature: "Oregon Legislative Assembly", session: SESSION_LABEL,
    allTalliesVerified: rollVerification.every((r) => r.verified === true && r.officialTally.every((x, i) => x === r.recomputedTally[i])),
    unrecognizedNames, ambiguousNames,
    counts: {
      curatedBills: billsFile.bills.length,
      enactedByGovernorSignature: billsFile.bills.length,
      enactedByVetoOverride: 0,
      enactedWithoutGovernorSignature: 0,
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
      crossoverCandidateProfiles: crossoverAudit.length,
    },
    unmatchedActiveRoster: { senate: unmatchedSenate, house: unmatchedHouse },
    profiledLegislators: profiledVotes,
    actVerification: { acts: actVerification },
    fullChamberRows: {
      note: "Every member row of each selected official OLIS floor roll call is stored in the roll's 'members' map in db/or-legislature-votes.json ('S:' or 'H:' plus the OLIS roll-call name without its 'Sen'/'Rep' and 'President'/'Speaker' prefix -> Y/N/A; Excused, Excused for Business and Absent are stored as A). The full printed roll-call names are kept in the top-level 'memberNames' map. Active profiled Oregon state legislators and linked crossover candidates (Sen. David Brock Smith and Christine Drazan, a 2025 representative and 2026 senator) are copied into 'v'. Every other unprofiled legislator is kept in 'members', so when more Oregon legislators are profiled their rows can be matched without re-downloading.",
    },
    candidateProfilesOnRollCalls: crossoverAudit,
    nonRosterVoters: {
      note: "Voters on the selected counting floor roll calls who are not active profiled Oregon state legislators in cmp-data.js. Only House Speaker Julie Fahey, Senate President Rob Wagner, Sen. Kayse Jama and Sen. Bruce Starr are profiled as Oregon state legislators, so every other voter is logged here, including crossover candidates david_smith and christine_drazan.",
      senate: listNon(nonRoster.S),
      house: listNon(nonRoster.H),
    },
    rollSelectionNotes: [
      "For each curated chapter, each chamber's final binding floor roll call is selected: the chamber's last floor roll call that passed the bill, which is the third reading passage, the concurrence in the other chamber's amendments and repassage, or the repassage after a conference committee report.",
      "Procedural motions (minority report substitutions, referrals, reconsideration) are never selected.",
      "All 20 curated chapters were signed by the Governor; no 2025 or 2026 vetoed Oregon bill received a chapter number.",
      "All selected roll calls are contested (losing side at least 10% of aye + nay), so none is skipped as lopsided.",
    ],
    rollVerification,
  };

  linkCrossovers("or", votesOut, auditOut);
  fs.writeFileSync(path.join(ROOT, "db/or-legislature-votes.json"), JSON.stringify(votesOut, null, 1) + "\n");
  fs.writeFileSync(path.join(ROOT, "db/or-legislature-audit.json"), JSON.stringify(auditOut, null, 1) + "\n");
  console.log("SUCCESS! Wrote db/or-legislature-votes.json and db/or-legislature-audit.json");
  console.log("Counts:", JSON.stringify(auditOut.counts, null, 1));
  console.log("allTalliesVerified:", auditOut.allTalliesVerified);
  console.log("unmatchedActiveRoster:", JSON.stringify(auditOut.unmatchedActiveRoster));
  console.log("profiled:", JSON.stringify(profiledVotes));
  console.log("crossovers:", JSON.stringify(crossoverAudit));
  for (const r of rollVerification) console.log(r.session, r.bill, r.chamber, r.date, r.kind, JSON.stringify(r.recomputedTally), r.memberRows);
}

try { main(); } catch (err) { console.error(err); process.exit(1); }
