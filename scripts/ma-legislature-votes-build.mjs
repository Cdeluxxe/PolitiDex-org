#!/usr/bin/env node
// Build db/ma-legislature-votes.json and db/ma-legislature-audit.json for the
// Massachusetts General Court, 194th General Court (2025-2026), from official
// malegislature.gov sources already downloaded under /workspace/ma-state-work/:
// - Session Laws Acts lists (acts2025.html, acts2026.html) for chapter numbers and
//   Governor approval notes,
// - bill history pages (bills/<bill>.html), which link each recorded roll call,
// - House "Yea and Nay" PDFs and Senate roll call PDFs (pdfs/*.txt, pdftotext -layout).
// Nothing is fetched live.
//
// Rules (Colt, Dec 21 2026): store EVERY verified final binding floor roll call of
// each curated Act, in both chambers wherever one was recorded, and tag each roll
// contested: true when the losing side has at least 5% of the Yea + Nay votes cast,
// contested: false otherwise. Nothing under the threshold is dropped.
// "Final binding" = each chamber's last recorded floor roll call on passage of the
// enacted text (enactment, acceptance of the conference committee report, or the
// chamber's passage to be engrossed when no later roll call was recorded).
// Amendment, quorum and procedural roll calls are not stored.
//
// Usage: node scripts/ma-legislature-votes-build.mjs [work dir]

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const WORK = process.argv[2] || process.env.MA_WORK_DIR || "/workspace/ma-state-work";

const BASE = "https://malegislature.gov";
const CONTESTED_AT = 0.05;
const SESSION_LABEL = "194th General Court (2025-2026)";

// [session, bill, chamber, roll number, date (from the official bill history), history action, kind, voted-on bill if different]
const SELECTED = [
  ["2025", "H58", "H", 25, "2025-02-26", "Enacted", "enactment"],
  ["2025", "H58", "S", 25, "2025-02-26", "Enacted", "enactment"],
  ["2025", "H4227", "H", 57, "2025-06-18", "Enacted", "enactment"],
  ["2025", "H4227", "S", 52, "2025-06-18", "Enacted", "enactment"],
  ["2025", "H4237", "H", 60, "2025-06-30", "Enacted", "enactment"],
  ["2025", "H4240", "H", 62, "2025-06-30", "Enacted", "enactment"],
  ["2025", "H4240", "S", 58, "2025-06-30", "Committee of conference report accepted, in concurrence", "conference"],
  ["2025", "S2575", "H", 71, "2025-07-31", "Committee of conference report accepted, in concurrence", "conference"],
  ["2025", "S2543", "H", 72, "2025-07-31", "Enacted", "enactment"],
  ["2025", "S2543", "S", 68, "2025-07-31", "Enacted", "enactment"],
  ["2025", "H4307", "H", 69, "2025-07-31", "Enacted", "enactment"],
  ["2025", "H4307", "S", 67, "2025-07-31", "Enacted", "enactment"],
  ["2025", "H4530", "H", 73, "2025-09-17", "Passed to be engrossed", "engrossment"],
  ["2025", "H4530", "S", 70, "2025-09-18", "Passed to be engrossed", "engrossment"],
  ["2025", "H4761", "H", 113, "2025-11-19", "Enacted", "enactment"],
  ["2025", "H4761", "S", 107, "2025-11-19", "Enacted", "enactment"],
  ["2025", "H4645", "H", 93, "2025-10-22", "Passed to be engrossed", "engrossment"],
  ["2025", "H4645", "S", 98, "2025-11-13", "Passed to be engrossed", "engrossment"],
  ["2026", "H5350", "H", 151, "2026-04-08", "Committee of conference report accepted", "conference"],
  ["2026", "H5350", "S", 146, "2026-04-09", "Enacted", "enactment"],
  ["2026", "H5470", "H", 205, "2026-06-04", "Enacted", "enactment"],
  ["2026", "H5470", "S", 188, "2026-06-04", "Committee of conference report accepted, in concurrence", "conference"],
  ["2026", "S2565", "H", 197, "2026-05-20", "Passed to be engrossed", "engrossment"],
  ["2026", "S2565", "S", 65, "2025-07-24", "Passed to be engrossed", "engrossment"],
  ["2026", "H5511", "H", 217, "2026-06-17", "Committee of conference report accepted", "conference"],
  ["2026", "H5511", "S", 195, "2026-06-18", "Enacted", "enactment"],
  ["2026", "H5555", "H", 224, "2026-07-01", "Enacted", "enactment"],
  ["2026", "H5555", "S", 200, "2026-07-01", "Enacted", "enactment"],
  ["2026", "S3106", "H", 221, "2026-07-01", "Passed to be engrossed", "engrossment"],
  ["2026", "H5620", "H", 251, "2026-07-30", "Enacted", "enactment"],
  ["2026", "H5620", "S", 158, "2026-05-07", "Passed to be engrossed", "engrossment", "H5316"],
  ["2026", "H5629", "H", 261, "2026-07-31", "Committee of conference report accepted", "conference"],
  ["2026", "H5629", "S", 229, "2026-07-31", "Committee of conference report accepted, in concurrence", "conference"],
  ["2026", "H5627", "H", 260, "2026-07-31", "Enacted", "enactment"],
  ["2026", "H5627", "S", 228, "2026-07-31", "Committee of conference report accepted, in concurrence", "conference"],
  ["2026", "S2726", "H", 254, "2026-07-31", "Enacted", "enactment"],
  ["2026", "S2726", "S", 104, "2025-11-13", "Passed to be engrossed", "engrossment"],
];

const NOTES = {
  "2026|H5620|S": "The enacted Act H.5620 was reported from the committee of conference on H.5316. The Senate recorded no roll call on the conference report or on enactment, so the Senate's last recorded passage roll call on this legislation, Senate Roll Call #158 on passing H.5316 to be engrossed (May 7, 2026, Yeas 37 to Nays 3), is stored.",
  "2025|H4237|S": "The Senate passed and enacted this Act without a recorded roll call.",
  "2025|S2575|S": "The Senate accepted the conference report and enacted this Act without a recorded roll call.",
  "2026|S3106|S": "The Senate passed and enacted this Act without a recorded roll call.",
};

const billFmt = (b) => b[0] + ". " + b.slice(1);
const pdfName = (c, n) => (c === "H" ? "HouseRollCall" : "SenateRollCall") + n;
const pdfUrl = (c, n) => BASE + "/RollCall/194/" + pdfName(c, n) + ".pdf";
const readTxt = (c, n) => fs.readFileSync(path.join(WORK, "pdfs", pdfName(c, n) + ".txt"), "utf8");

function parseHouse(t) {
  const m = t.match(/No\.\s*(\d+)\s+(\d+) YEAS\s+(\d+) NAYS\s+(\d+) N\/V/);
  if (!m) throw new Error("house header not found");
  const printed = [Number(m[2]), Number(m[3]), Number(m[4])];
  const d = t.match(/(\d\d)\/(\d\d)\/(\d{4})/);
  const date = d[3] + "-" + d[1] + "-" + d[2];
  const lines = t.split("\n");
  const title = lines.slice(1, 3).map((l) => l.trim()).filter(Boolean).join(" ").replace(/\s+Yea and Nay\s*$/, "").trim();
  const votes = {};
  let started = false;
  for (const l of lines) {
    if (!started) { if (/YEAS/.test(l) && /N\/V/.test(l)) started = true; continue; }
    if (/AFTER VOTE/.test(l)) break;
    for (const mm of l.matchAll(/(?:^|\s)([YNXP])\s+(.+?)(?=\s{2,}[YNXP]\s|\s*$)/g)) {
      let name = mm[2].trim().replace(/\s*\*$/, "").trim();
      const lead = name.match(/^--(.+)--$/);
      if (lead) name = lead[1];
      if (name in votes) throw new Error("duplicate house name " + name);
      votes[name] = mm[1];
    }
  }
  return { no: Number(m[1]), printed, date, title, votes };
}

function parseSenate(t) {
  const m = t.match(/Senate -- Roll Call #(\d+)/);
  if (!m) throw new Error("senate header not found");
  const lines = t.split("\n");
  const title = lines.slice(1).map((l) => l.trim()).find(Boolean);
  let sec = null;
  const votes = {}, totals = {};
  for (const l of lines) {
    const s = l.trim();
    const sm = s.match(/^(YEAS|NAYS|ABSENT OR NOT VOTING|NOT VOTING|ABSENT)\s*(?:[.\u2212-]|$)/);
    if (sm) {
      sec = sm[1];
      const tm = s.match(/[\u2212-]\s*(\d+)\.\s*$/);
      if (tm) totals[sec] = Number(tm[1]);
      continue;
    }
    if (!sec || !s) continue;
    const tm = s.match(/[\u2212-]\s*(\d+)\.\s*$/);
    const body = s.replace(/[\u2212-]\s*(\d+)\.\s*$/, "").trim();
    if (tm) totals[sec] = Number(tm[1]);
    if (!body) continue;
    for (const raw of body.split(/\s{2,}/)) {
      const name = raw.trim();
      if (!name) continue;
      if (name in votes) throw new Error("duplicate senate name " + name);
      votes[name] = sec === "YEAS" ? "Y" : sec === "NAYS" ? "N" : "X";
    }
  }
  const cnt = { Y: 0, N: 0, X: 0 };
  for (const v of Object.values(votes)) cnt[v]++;
  const printed = [totals.YEAS || 0, totals.NAYS || 0, (totals["ABSENT OR NOT VOTING"] || 0) + (totals["NOT VOTING"] || 0) + (totals.ABSENT || 0)];
  return { no: Number(m[1]), printed, title, votes, cnt };
}

const H_ALIAS = { "Moran F.": "Moran, F.", "Moran J.": "Moran, J.", "Moran M.": "Moran, M.", "Silvia": "Silvia, A.", "Sylvia": "Sylvia, M." };
const hKey = (n) => H_ALIAS[n] || n;

const sb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), sb);
const CMP = sb.window.CMP_DATA || {};
const norm = (s) => String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const profiled = Object.entries(CMP).filter(([, v]) => v && v.state === "Massachusetts" && !v.former && v.status !== "former" &&
  /^(Massachusetts State Senator|Massachusetts State Representative|State Senate President|State House Speaker)$/i.test(v.office || ""));
const isSen = (v) => /Senator|Senate President/i.test(v.office || "");

const HOUSE_MAP = {
  ron_mariano: ["Mr. Speaker"],
  frank_moran_ma: ["Moran, F."], john_moran_ma: ["Moran, J."], michael_moran_ma: ["Moran, M."],
  adrianne_ramos_ma: ["Ramos, A."], orlando_ramos_ma: ["Ramos, O."],
  david_rogers_ma: ["Rogers, D."], john_rogers_ma: ["Rogers, J."],
  silvia_ma: ["Silvia, A."], sylvia_ma: ["Sylvia, M."],
};

function main() {
  const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-massachusetts-bills.json"), "utf8"));
  const curated = new Map(billsFile.bills.map((b) => [b.session + "|" + b.bill.replace(/[.\s]/g, ""), b]));
  const acts = JSON.parse(fs.readFileSync(path.join(WORK, "acts_all.json"), "utf8"));

  const rolls = [];
  const rollVerification = [];
  const memberNames = {};
  const allSenateNames = new Set(), allHouseNames = new Set();

  for (const [session, bill, c, n, date, action, kind, votedOn] of SELECTED) {
    const key = session + "|" + bill;
    if (!curated.get(key)) throw new Error("not curated " + key);
    const t = readTxt(c, n);
    let printed, counts, members = {}, pdfTitle;
    if (c === "H") {
      const p = parseHouse(t);
      if (p.no !== n) throw new Error("house roll number mismatch " + n);
      if (p.date !== date) throw new Error("house date mismatch " + n + " " + p.date + " vs " + date);
      printed = p.printed; pdfTitle = p.title;
      counts = { Y: 0, N: 0, X: 0 };
      for (const [name, code] of Object.entries(p.votes)) {
        const k = "H:" + hKey(name);
        const v = code === "Y" ? "Y" : code === "N" ? "N" : "A";
        if (k in members) throw new Error("duplicate normalized " + k);
        members[k] = v;
        if (code === "Y") counts.Y++; else if (code === "N") counts.N++; else counts.X++;
        memberNames[k] = hKey(name); allHouseNames.add(hKey(name));
      }
    } else {
      const p = parseSenate(t);
      if (p.no !== n) throw new Error("senate roll number mismatch " + n);
      printed = p.printed; pdfTitle = p.title;
      counts = p.cnt;
      for (const [name, code] of Object.entries(p.votes)) {
        const k = "S:" + name;
        members[k] = code === "Y" ? "Y" : code === "N" ? "N" : "A";
        memberNames[k] = name; allSenateNames.add(name);
      }
    }
    const recomputed = [counts.Y, counts.N, counts.X];
    const verified = recomputed[0] === printed[0] && recomputed[1] === printed[1] && recomputed[2] === printed[2];
    if (!verified) throw new Error("tally mismatch " + c + n + " " + printed + " vs " + recomputed);
    const losingShare = printed[0] + printed[1] > 0 ? Math.min(printed[0], printed[1]) / (printed[0] + printed[1]) : 0;
    const contested = losingShare >= CONTESTED_AT - 1e-9;
    const chamberWord = c === "S" ? "Senate" : "House";
    const motion = chamberWord + (c === "S" ? " roll call #" : " Yea and Nay No. ") + n + " (" + action + ")";
    const roll = {
      b: billFmt(bill), s: session, c, d: date,
      vk: pdfName(c, n),
      m: motion,
      r: printed[0] > printed[1] ? "Passed" : "Rejected",
      t: printed,
      u: pdfUrl(c, n),
      contested,
      losingShare: Math.round(losingShare * 10000) / 10000,
      v: {},
      members: Object.fromEntries(Object.entries(members).sort(([a], [b]) => a.localeCompare(b))),
    };
    if (votedOn) roll.votedOn = billFmt(votedOn);
    if (NOTES[key + "|" + c]) roll.note = NOTES[key + "|" + c];
    rolls.push(roll);
    rollVerification.push({
      bill: billFmt(bill), session, chamber: c, date, rollCall: (c === "S" ? "Senate Roll Call #" : "House Yea and Nay No. ") + n,
      pdfTitle, historyAction: action, kind, votedOnBill: votedOn ? billFmt(votedOn) : billFmt(bill),
      votesUrl: pdfUrl(c, n), officialTally: printed, recomputedTally: recomputed, memberRows: Object.keys(members).length,
      losingShare: roll.losingShare, contested, verified,
      ...(NOTES[key + "|" + c] ? { note: NOTES[key + "|" + c] } : {}),
    });
  }

  const senateProfiles = profiled.filter(([, v]) => isSen(v));
  const houseProfiles = profiled.filter(([, v]) => !isSen(v));
  const senNames = [...allSenateNames];
  const houseNames = [...allHouseNames];
  const matchSenate = (name) => {
    const parts = name.split(" ");
    const last = norm(parts[parts.length - 1]), first = norm(parts[0]);
    const byLast = senNames.filter((n) => norm(n.split(",")[0].split(" ").pop()) === last);
    if (byLast.length <= 1) return byLast;
    return byLast.filter((n) => norm(n.split(",")[1] || "").trim().startsWith(first.slice(0, 3)));
  };
  const matchHouse = (id, name) => {
    if (HOUSE_MAP[id]) return HOUSE_MAP[id];
    const parts = name.split(" ");
    const last = norm(parts[parts.length - 1]);
    return houseNames.filter((n) => norm(n.split(",")[0].split(" ")[0]) === last);
  };
  const profileKeys = {};
  const unmatched = { senate: [], house: [] };
  const ambiguous = [];
  for (const [id, v] of senateProfiles) {
    const hit = matchSenate(v.name);
    if (hit.length === 1) profileKeys[id] = { c: "S", keys: ["S:" + hit[0]], printed: hit };
    else if (hit.length === 0) unmatched.senate.push({ id, name: v.name });
    else ambiguous.push({ id, name: v.name, candidates: hit });
  }
  for (const [id, v] of houseProfiles) {
    const hit = matchHouse(id, v.name);
    if (hit.length === 1) profileKeys[id] = { c: "H", keys: ["H:" + hit[0]], printed: hit };
    else if (hit.length === 0) unmatched.house.push({ id, name: v.name });
    else ambiguous.push({ id, name: v.name, candidates: hit });
  }

  const profiledLegislators = {};
  let matchedActiveVoteRows = 0;
  for (const r of rolls) {
    for (const [id, pk] of Object.entries(profileKeys)) {
      if (pk.c !== r.c) continue;
      const code = r.members[pk.keys[0]];
      if (!code) continue;
      r.v[id] = code;
      const p = profiledLegislators[id] || (profiledLegislators[id] = { name: CMP[id].name, office: CMP[id].office, district: CMP[id].district || null, chamber: r.c === "S" ? "Senate" : "House", matchedRollCallName: pk.printed[0], rollCalls: 0, yes: 0, no: 0, notVoting: 0, contestedRollCalls: 0 });
      p.rollCalls++;
      if (code === "Y") p.yes++; else if (code === "N") p.no++; else p.notVoting++;
      if (r.contested && (code === "Y" || code === "N")) p.contestedRollCalls++;
      matchedActiveVoteRows++;
    }
    r.v = Object.fromEntries(Object.entries(r.v).sort(([a], [b]) => a.localeCompare(b)));
  }

  const candidates = Object.entries(CMP).filter(([, v]) => v && v.state === "Massachusetts" && /Candidate/i.test(v.office || ""));
  const candidateProfilesOnRollCalls = [];
  for (const [id, v] of candidates) {
    const parts = String(v.name).split(" ");
    const last = norm(parts[parts.length - 1]);
    const hHits = houseNames.filter((n) => norm(n.split(",")[0].split(" ")[0]) === last);
    const sHits = senNames.filter((n) => norm(n.split(",")[0].split(" ").pop()) === last);
    const sameSurnameProfiles = profiled.filter(([, p]) => norm(String(p.name).split(" ").pop()) === last).map(([pid, p]) => pid + " (" + p.name + ")");
    candidateProfilesOnRollCalls.push({ id, name: v.name, office: v.office, houseRollCallSurnameMatches: hHits, senateRollCallSurnameMatches: sHits, profiledLegislatorsWithSameSurname: sameSurnameProfiles,
      crossover: false, note: (hHits.length || sHits.length) ? "Surname appears on roll calls, but it belongs to a different person already profiled as a Massachusetts state legislator." : "No roll-call name matches; not a sitting Massachusetts state legislator." });
  }

  const totalRows = rolls.reduce((a, r) => a + Object.keys(r.members).length, 0);
  const contestedRolls = rolls.filter((r) => r.contested).length;
  const matchedSen = senateProfiles.filter(([id]) => profileKeys[id]).length;
  const matchedHouse = houseProfiles.filter(([id]) => profileKeys[id]).length;
  const billsOut = {};
  for (const b of billsFile.bills) {
    billsOut[b.session + "|" + b.bill] = { title: b.title, officialTitle: b.officialTitle, session: b.session, billNum: b.bill, chapter: b.chapter, outcome: b.outcome, sourceUrl: b.sourceUrl };
  }
  const actVerification = billsFile.bills.map((b) => {
    const a = acts.find((x) => String(x.year) === b.session && x.bill === b.bill.replace(/[.\s]/g, ""));
    const stored = rolls.filter((r) => r.s === b.session && r.b === b.bill);
    return { bill: b.bill, session: b.session, actsChapter: "Chapter " + b.chapter + " of the Acts of " + b.session, actsChapterUrl: b.chapterUrl,
      sessionLawsTitle: a ? a.title : null, sessionLawsNote: a ? a.note : null, chapterMatches: !!a && a.chapter === b.chapter && a.title.replace(/\.$/, "") === b.officialTitle,
      outcome: b.outcome, billRecordUrl: b.sourceUrl, storedRolls: stored.map((r) => r.c + " " + r.vk + " " + r.t.join("-") + (r.contested ? " contested" : " not contested")) };
  });
  const bad = actVerification.filter((a) => !a.chapterMatches);
  if (bad.length) throw new Error("chapter mismatch " + JSON.stringify(bad));

  const common = { state: "MA", stateName: "Massachusetts", legislature: "Massachusetts General Court", session: SESSION_LABEL };
  const votesOut = {
    ...common,
    source: billsFile.source,
    contestedRule: "contested is true when the losing side has at least 5% of the Yea + Nay votes cast, false otherwise.",
    contestedAt: CONTESTED_AT,
    bills: billsOut,
    rolls,
    memberNames: Object.fromEntries(Object.entries(memberNames).sort(([a], [b]) => a.localeCompare(b))),
  };
  const nonRoster = { senate: [], house: [] };
  for (const [k, name] of Object.entries(memberNames)) {
    const c = k[0];
    const isProfiled = Object.values(profileKeys).some((pk) => pk.keys.includes(k));
    if (isProfiled) continue;
    const votes = rolls.filter((r) => r.c === c && k in r.members).length;
    nonRoster[c === "S" ? "senate" : "house"].push({ name, memberKey: k, kind: "not an active profiled Massachusetts state legislator in cmp-data.js (former member, or seat changed during the session)", votes });
  }
  const auditOut = {
    ...common,
    allTalliesVerified: rollVerification.every((r) => r.verified),
    unrecognizedNames: [],
    ambiguousNames: ambiguous,
    counts: {
      curatedBills: billsFile.bills.length,
      curated2025: billsFile.bills.filter((b) => b.session === "2025").length,
      curated2026: billsFile.bills.filter((b) => b.session === "2026").length,
      storedRolls: rolls.length,
      senateRolls: rolls.filter((r) => r.c === "S").length,
      houseRolls: rolls.filter((r) => r.c === "H").length,
      contestedRolls,
      notContestedRolls: rolls.length - contestedRolls,
      contestedSenateRolls: rolls.filter((r) => r.c === "S" && r.contested).length,
      contestedHouseRolls: rolls.filter((r) => r.c === "H" && r.contested).length,
      actsWithBothChambers: billsFile.bills.filter((b) => { const s = rolls.filter((r) => r.s === b.session && r.b === b.bill); return s.some((r) => r.c === "S") && s.some((r) => r.c === "H"); }).length,
      totalChamberVoteRows: totalRows,
      memberRowsStored: totalRows,
      matchedActiveVoteRows,
      activeSenateRoster: senateProfiles.length,
      matchedActiveSenators: matchedSen,
      activeHouseRoster: houseProfiles.length,
      matchedActiveHouse: matchedHouse,
      activeProfiledLegislators: profiled.length,
      matchedActiveProfiledLegislators: matchedIds(profileKeys),
      crossoverCandidates: candidateProfilesOnRollCalls.filter((c) => c.crossover).length,
    },
    unmatchedActiveRoster: unmatched,
    profiledLegislators: Object.fromEntries(Object.entries(profiledLegislators).sort(([a], [b]) => a.localeCompare(b))),
    actVerification,
    fullChamberRows: { note: "Every member row printed on each stored official roll call PDF is kept in the roll's 'members' map in db/ma-legislature-votes.json ('S:' or 'H:' plus the printed roll-call name -> Y/N/A; X and P on House roll calls are stored as A). House roll calls print the Minority Leader and another leader between dashes ('--Jones--', '--Whipps--'), stored as Jones and Whipps. Printed variants of the same House member ('Moran F.' / 'Moran, F.', 'Silvia' / 'Silvia, A.', 'Sylvia' / 'Sylvia, M.') are normalized to one key, and names are kept in 'memberNames'. The Speaker is printed 'Mr. Speaker' (Ron Mariano). Only active profiled Massachusetts legislators are copied into 'v'." },
    candidateProfilesOnRollCalls,
    nonRosterVoters: { note: "Voters on stored roll calls who are not active profiled Massachusetts state legislators.", ...nonRoster },
    rollSelectionNotes: [
      "Each chamber's last recorded floor roll call on passage of the enacted text is stored: the enactment vote when recorded, otherwise acceptance of the conference committee report, otherwise the chamber's passage to be engrossed.",
      "Every stored roll call is kept, including roll calls under the 5% contested threshold, which are tagged contested: false and shown only in the Full record view.",
      "Amendment, quorum and procedural roll calls (including the FY2026 budget line-item veto overrides) are not stored.",
      "Three chambers recorded no roll call at all: the Senate on 2025 H.4237, 2025 S.2575 and 2026 S.3106.",
      NOTES["2026|H5620|S"],
    ],
    rollVerification,
  };
  fs.writeFileSync(path.join(ROOT, "db/ma-legislature-votes.json"), JSON.stringify(votesOut, null, 1) + "\n");
  fs.writeFileSync(path.join(ROOT, "db/ma-legislature-audit.json"), JSON.stringify(auditOut, null, 1) + "\n");
  console.log(JSON.stringify(auditOut.counts, null, 1));
  console.log("unmatched", JSON.stringify(unmatched), "ambiguous", JSON.stringify(ambiguous));
  console.log("candidates", JSON.stringify(candidateProfilesOnRollCalls.map((c) => [c.id, c.houseRollCallSurnameMatches, c.senateRollCallSurnameMatches, c.profiledLegislatorsWithSameSurname])));
  for (const r of rollVerification) console.log(r.session, r.bill, r.chamber, r.rollCall, r.officialTally.join("-"), r.contested ? "C" : "-", r.memberRows);
}
function matchedIds(pk) { return Object.keys(pk).length; }
try { main(); } catch (e) { console.error(e); process.exit(1); }
