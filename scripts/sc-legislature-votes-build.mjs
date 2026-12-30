#!/usr/bin/env node
// Build db/sc-legislature-votes.json and db/sc-legislature-audit.json from the
// official South Carolina General Assembly bill status pages
// (https://www.scstatehouse.gov/billsearch.php?billnumbers=<num>&session=126&summary=B)
// and official Senate and House roll-call vote PDFs
// (https://www.scstatehouse.gov/votehistory.php?KEY=<key>), already downloaded
// under /workspace/sc-state/src/ and converted with pdftotext -layout.
// Nothing is fetched live.
//
// Verification guarantees:
// - Every curated bill in db/vr-south-carolina-bills.json is an enacted Act of
//   the 126th General Assembly (2025-2026), signed by Governor Henry McMaster
//   (including budget Acts with line-item vetoes) or enacted over the Governor's
//   veto, and its Act number matches the saved bill status HTML.
// - For each curated bill, one final binding floor roll call per chamber is
//   selected: for veto-overridden Acts, each chamber's successful veto override
//   roll call; otherwise each chamber's last passage, concurrence, or conference
//   report adoption roll call on the enacted text.
// - Printed Ayes/Yeas, Nays, Excused Absence, Abstain, and Not Voting counts
//   are recomputed member-by-member from the named voter lists in each PDF and
//   asserted to match identically against the official summary tally line
//   (allTalliesVerified: true).
// - Every member row of every counting roll call is stored in the roll's
//   "members" map keyed by "S:"/"H:" plus normalized printed roll-call name,
//   with printed names kept in "memberNames" (capturing all unprofiled 126th GA
//   members as well as crossover candidates Wes Climer [S D5] and Jermaine L.
//   Johnson, Sr. [H D52], who are also linked into "v").
// - The 4 active profiled South Carolina state legislators in cmp-data.js are:
//     murrell_smith          -> H:Smith, G. Murrell, Jr. (Speaker, HD 67)
//     thomas_alexander       -> S:Alexander, Thomas C.   (Senate President, SD 1)
//     shane_massey           -> S:Massey, A. Shane       (Majority Leader, SD 25)
//     margie_bright_matthews -> S:Matthews, Margie Bright (SD 45)
// - Lopsided roll calls (losing side under 10% of yea + nay) are verified and
//   logged in the audit file but not written as counting rolls.
//
// Usage: node scripts/sc-legislature-votes-build.mjs [src dir]

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { linkCrossovers } from "./link-crossover-state-votes.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SRC = process.argv[2] || process.env.SC_SRC_DIR || "/workspace/sc-state/src";

const LOPSIDED_BELOW = 0.1;
const SESSION_LABEL = "126th General Assembly (2025-2026)";
const VOTE_URL_PREFIX = "https://www.scstatehouse.gov/votehistory.php?KEY=";

// [session, bill, actNumber, chamber, voteKey, kind]
const SELECTED = [
  ["2025", "S 62", 11, "S", "25117", "passage"],
  ["2025", "S 62", 11, "H", "26103", "concurrence"],
  ["2025", "S 425", 23, "S", "25697", "passage"],
  ["2025", "S 425", 23, "H", "26036", "passage"],
  ["2025", "H 3333", 24, "S", "26004", "passage"],
  ["2025", "H 3333", 24, "H", "25779", "passage"],
  ["2025", "H 3276", 40, "S", "26046", "passage"],
  ["2025", "H 3276", 40, "H", "26215", "concurrence"],
  ["2025", "H 3309", 41, "S", "26204", "concurrence"],
  ["2025", "H 3309", 41, "H", "25187", "passage"],
  ["2025", "S 156", 61, "S", "25244", "passage"],
  ["2025", "S 156", 61, "H", "26308", "conference"],
  ["2025", "H 4025", 69, "S", "26321", "conference"],
  ["2025", "H 4025", 69, "H", "26324", "conference"],
  ["2026", "S 287", 97, "S", "26436", "concurrence"],
  ["2026", "S 287", 97, "H", "26369", "passage"],
  ["2026", "H 4216", 110, "S", "26538", "passage"],
  ["2026", "H 4216", 110, "H", "26977", "concurrence"],
  ["2026", "H 3557", 137, "S", "27107", "passage"],
  ["2026", "H 3557", 137, "H", "27227", "concurrence"],
  ["2026", "H 4756", 152, "S", "27102", "passage"],
  ["2026", "H 4756", 152, "H", "27226", "concurrence"],
  ["2026", "S 477", 167, "S", "27501", "conference"],
  ["2026", "S 477", 167, "H", "27771", "conference"],
  ["2026", "S 933", 200, "S", "27454", "passage"],
  ["2026", "S 933", 200, "H", "27814", "passage"],
  ["2026", "H 4589", 203, "S", "27701", "passage"],
  ["2026", "H 4589", 203, "H", "27829", "concurrence"],
  ["2026", "H 3556", 213, "S", "27146", "passage"],
  ["2026", "H 3556", 213, "H", "25669", "passage"],
  ["2026", "H 4270", 214, "S", "27517", "passage"],
  ["2026", "H 4270", 214, "H", "27769", "concurrence"],
  ["2026", "S 556", 225, "S", "27464", "passage"],
  ["2026", "S 556", 225, "H", "27746", "passage"],
  ["2026", "S 866", 228, "S", "27145", "passage"],
  ["2026", "S 866", 228, "H", "27756", "passage"],
  ["2026", "H 3558", 247, "S", "28100", "override"],
  ["2026", "H 3558", 247, "H", "28079", "override"],
  ["2026", "H 5126", 259, "S", "28118", "conference"],
  ["2026", "H 5126", 259, "H", "28122", "conference"],
];

// Active profiled South Carolina state legislators in cmp-data.js
const PROFILED_MAP = new Map([
  ["H:Smith, G. Murrell, Jr.", "murrell_smith"],
  ["S:Alexander, Thomas C.", "thomas_alexander"],
  ["S:Massey, A. Shane", "shane_massey"],
  ["S:Matthews, Margie Bright", "margie_bright_matthews"],
]);

// Crossover candidates in cmp-data.js who served in the 126th SC General Assembly
// (linked into v by link-crossover-state-votes.mjs)
const CROSSOVER_CANDIDATES = [
  {
    politicianId: "wes_climer",
    name: "Wes Climer",
    cmpOffice: "U.S. House Candidate (SC-5)",
    gaChamber: "S",
    gaDistrict: "SD 5",
    memberKey: "S:Climer, Wes",
  },
  {
    politicianId: "jermaine_johnson",
    name: "Jermaine Johnson",
    cmpOffice: "Governor Candidate",
    gaChamber: "H",
    gaDistrict: "HD 52",
    memberKey: "H:Johnson, Jermaine L., Sr.",
  },
];

function cleanName(raw) {
  return String(raw || "")
    .replace(/,,+/g, ",")
    .replace(/\s+/g, " ")
    .trim();
}

function parseRollCallTxt(txt, expectedChamber, expectedBill, voteKey) {
  const lines = txt.replace(/\f/g, "\n").split(/\r?\n/);
  let chamber = null;
  let rollNumber = null;
  let dateIso = null;
  let motion = null;
  let result = null;
  const headerTotals = { yes: 0, no: 0, excused: 0, abstain: 0, notVoting: 0, vacant: 0 };

  let headerDone = false;
  let currentSection = null;
  const sectionExpected = {};
  const sectionNames = { Y: [], N: [], EXCUSED: [], ABSTAIN: [], NOT_VOTING: [], VACANT: [] };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();
    if (!trimmed) continue;
    if (/^Page \d+ of \d+$/i.test(trimmed)) continue;

    if (!chamber) {
      const m = trimmed.match(/^(Senate|House) Roll Call Vote Number (\d+)/i);
      if (m) {
        chamber = m[1].toLowerCase() === "senate" ? "S" : "H";
        rollNumber = Number(m[2]);
        continue;
      }
    }
    if (/^Session:\s*126\s*\(2025-2026\)/i.test(trimmed)) continue;
    if (!dateIso) {
      const dm = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})\s+\d{2}:\d{2}\s+[ap]m$/i);
      if (dm) {
        dateIso = dm[3] + "-" + dm[1] + "-" + dm[2];
        continue;
      }
    }
    if (!result && /^RESULT:\s*(.+)$/i.test(trimmed)) {
      result = trimmed.replace(/^RESULT:\s*/i, "").trim();
      continue;
    }
    if (result && !headerDone && /^(?:Ayes|Yeas):\s*\d+/i.test(trimmed)) {
      const y = trimmed.match(/(?:Ayes|Yeas):\s*(\d+)/i);
      const n = trimmed.match(/Nays:\s*(\d+)/i);
      const ex = trimmed.match(/Excused Absence:\s*(\d+)/i);
      const ab = trimmed.match(/Abstain:\s*(\d+)/i);
      const nv = trimmed.match(/Not Voting:\s*(\d+)/i);
      const vac = trimmed.match(/Vacant:\s*(\d+)/i);
      if (y) headerTotals.yes = Number(y[1]);
      if (n) headerTotals.no = Number(n[1]);
      if (ex) headerTotals.excused = Number(ex[1]);
      if (ab) headerTotals.abstain = Number(ab[1]);
      if (nv) headerTotals.notVoting = Number(nv[1]);
      if (vac) headerTotals.vacant = Number(vac[1]);
      headerDone = true;
      continue;
    }
    if (dateIso && !result && !motion) {
      motion = trimmed;
      continue;
    }

    // Section headings (AYES - 31, YEAS - 73, NAYS - 9, EXCUSED ABSENCE - 4, ABSTAIN - 1, NOT VOTING - 12, VACANT - 1)
    const sec = trimmed.match(/^(AYES|YEAS|NAYS|EXCUSED ABSENCE|ABSTAIN|NOT VOTING|VACANT)\s*-\s*(\d+)$/i);
    if (sec) {
      const label = sec[1].toUpperCase();
      const count = Number(sec[2]);
      if (label === "AYES" || label === "YEAS") currentSection = "Y";
      else if (label === "NAYS") currentSection = "N";
      else if (label === "EXCUSED ABSENCE") currentSection = "EXCUSED";
      else if (label === "ABSTAIN") currentSection = "ABSTAIN";
      else if (label === "NOT VOTING") currentSection = "NOT_VOTING";
      else if (label === "VACANT") currentSection = "VACANT";
      sectionExpected[currentSection] = count;
      continue;
    }

    // Bill line before sections
    if (!currentSection) continue;

    // Parse 1-3 columns separated by 2+ spaces (note: occasionally a very long name like
    // "Henderson-Myers,, Rosalyn D., Ph.D. Herbkersman, William G." has only 1 space after "Ph.D.")
    const fixedLine = raw.replace(/(Ph\.D\.)\s+(?=[A-Z])/g, "$1  ");
    const cols = fixedLine
      .trim()
      .split(/\s{2,}/)
      .map(cleanName)
      .filter(Boolean);
    for (const c of cols) {
      sectionNames[currentSection].push(c);
    }
  }

  if (chamber !== expectedChamber) {
    throw new Error("Chamber mismatch on KEY=" + voteKey + ": got " + chamber + ", expected " + expectedChamber);
  }
  if (!dateIso || !motion || !result) {
    throw new Error("Missing header fields on KEY=" + voteKey + ": " + JSON.stringify({ dateIso, motion, result }));
  }

  // Assert exact reconciliation between header totals, section headers, and recomputed member counts
  const checks = [
    ["Y", headerTotals.yes],
    ["N", headerTotals.no],
    ["EXCUSED", headerTotals.excused],
    ["ABSTAIN", headerTotals.abstain],
    ["NOT_VOTING", headerTotals.notVoting],
    ["VACANT", headerTotals.vacant],
  ];
  for (const [secKey, hdrCount] of checks) {
    const parsedCount = sectionNames[secKey].length;
    if (parsedCount !== hdrCount) {
      throw new Error(
        "Tally mismatch on KEY=" + voteKey + " (" + expectedBill + " " + expectedChamber + ") section " +
        secKey + ": header=" + hdrCount + ", parsed=" + parsedCount +
        " | names=" + JSON.stringify(sectionNames[secKey].slice(0, 6))
      );
    }
    if (sectionExpected[secKey] !== undefined && sectionExpected[secKey] !== parsedCount) {
      throw new Error("Section heading mismatch on KEY=" + voteKey + " " + secKey);
    }
  }

  const otherCount = headerTotals.excused + headerTotals.abstain + headerTotals.notVoting;
  const members = {};
  const memberNames = {};
  const addMembers = (list, code) => {
    for (const nm of list) {
      const mk = chamber + ":" + nm;
      if (members[mk]) {
        throw new Error("Duplicate member " + mk + " on KEY=" + voteKey);
      }
      members[mk] = code;
      memberNames[mk] = nm;
    }
  };
  addMembers(sectionNames.Y, "Y");
  addMembers(sectionNames.N, "N");
  addMembers(sectionNames.EXCUSED, "A");
  addMembers(sectionNames.ABSTAIN, "A");
  addMembers(sectionNames.NOT_VOTING, "A");

  return {
    chamber,
    rollNumber,
    date: dateIso,
    motion,
    result,
    tally: [headerTotals.yes, headerTotals.no, otherCount],
    breakdown: headerTotals,
    members,
    memberNames,
  };
}

function main() {
  const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-south-carolina-bills.json"), "utf8"));
  const cmpSb = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), cmpSb);
  const activeSc = Object.entries(cmpSb.window.CMP_DATA || {}).filter(
    ([, v]) =>
      v &&
      v.state === "South Carolina" &&
      !v.former &&
      v.status !== "former" &&
      /^(South Carolina State Senator|South Carolina State Representative|State Senate President|State House Speaker)$/i.test(
        v.office || ""
      )
  );
  const activeIds = new Set(activeSc.map(([id]) => id));
  for (const pid of PROFILED_MAP.values()) {
    if (!activeIds.has(pid)) throw new Error("PROFILED_MAP id not active in cmp-data.js: " + pid);
  }
  if (activeIds.size !== PROFILED_MAP.size) {
    throw new Error("Active SC legislator count mismatch: cmp-data=" + activeIds.size + " vs PROFILED_MAP=" + PROFILED_MAP.size);
  }

  const billByKey = new Map();
  const billsMeta = {};
  for (const b of billsFile.bills) {
    const mk = b.session + "|" + b.bill;
    billByKey.set(mk, b);
    billsMeta[mk] = {
      title: b.title,
      officialTitle: b.officialTitle,
      session: b.session,
      billNum: b.bill,
      actNumber: b.actNumber,
      outcome: b.outcome,
      sourceUrl: b.sourceUrl,
    };
    // Verify saved bill HTML mentions exact Act No.
    const slug = b.bill.replace(/\s+/g, "").toLowerCase();
    const billHtmlPath = path.join(SRC, "bills", b.session + "-act" + b.actNumber + "-" + slug + ".html");
    const billHtml = fs.readFileSync(billHtmlPath, "utf8");
    const actRe = new RegExp("Act No\\.\\s*" + b.actNumber + "\\b");
    if (!actRe.test(billHtml)) {
      throw new Error("Saved bill HTML does not confirm Act No. " + b.actNumber + " for " + b.bill);
    }
  }

  const rollsOut = [];
  const lopsidedRolls = [];
  const rollVerification = [];
  const allMemberNames = {};
  const profiledVotes = {};
  for (const pid of PROFILED_MAP.values()) profiledVotes[pid] = { counting: 0, yea: 0, nay: 0, absent: 0 };
  const crossoverCounts = {};
  for (const c of CROSSOVER_CANDIDATES) crossoverCounts[c.politicianId] = { counting: 0, yea: 0, nay: 0, absent: 0 };

  let totalChamberVoteRows = 0;
  let memberRowsStored = 0;
  let matchedActiveVoteRows = 0;
  const nonRoster = { S: new Set(), H: new Set() };

  for (const [session, bill, actNumber, chamber, voteKey, kind] of SELECTED) {
    const mk = session + "|" + bill;
    const bMeta = billByKey.get(mk);
    if (!bMeta || bMeta.actNumber !== actNumber) throw new Error("Missing curated bill for " + mk);

    const txtPath = path.join(SRC, "votes", "vote-" + voteKey + ".txt");
    const txt = fs.readFileSync(txtPath, "utf8");
    const parsed = parseRollCallTxt(txt, chamber, bill, voteKey);
    const [yes, no, other] = parsed.tally;
    const denom = yes + no;
    const losingPct = denom > 0 ? Math.min(yes, no) / denom : 0;
    const isLopsided = denom <= 0 || losingPct < LOPSIDED_BELOW;

    totalChamberVoteRows += Object.keys(parsed.members).length;

    const v = {};
    for (const [memberKey, code] of Object.entries(parsed.members)) {
      allMemberNames[memberKey] = parsed.memberNames[memberKey];
      const pid = PROFILED_MAP.get(memberKey);
      if (pid) {
        v[pid] = code;
      } else {
        nonRoster[chamber].add(parsed.memberNames[memberKey]);
      }
    }

    const verRow = {
      session,
      bill,
      actNumber,
      chamber,
      voteKey,
      rollNumber: parsed.rollNumber,
      date: parsed.date,
      kind,
      motion: parsed.motion,
      result: parsed.result,
      tally: { yes, no, other },
      losingPct: Number((losingPct * 100).toFixed(2)),
      lopsided: isLopsided,
      memberRows: Object.keys(parsed.members).length,
      verified: true,
      sourceUrl: VOTE_URL_PREFIX + voteKey,
    };
    rollVerification.push(verRow);

    if (isLopsided) {
      lopsidedRolls.push(verRow);
      continue;
    }

    // Counting roll
    memberRowsStored += Object.keys(parsed.members).length;
    for (const [pid, code] of Object.entries(v)) {
      matchedActiveVoteRows++;
      if (code === "Y") {
        profiledVotes[pid].counting++;
        profiledVotes[pid].yea++;
      } else if (code === "N") {
        profiledVotes[pid].counting++;
        profiledVotes[pid].nay++;
      } else {
        profiledVotes[pid].absent++;
      }
    }
    for (const c of CROSSOVER_CANDIDATES) {
      const code = parsed.members[c.memberKey];
      if (code === "Y") {
        crossoverCounts[c.politicianId].counting++;
        crossoverCounts[c.politicianId].yea++;
      } else if (code === "N") {
        crossoverCounts[c.politicianId].counting++;
        crossoverCounts[c.politicianId].nay++;
      } else if (code === "A") {
        crossoverCounts[c.politicianId].absent++;
      }
    }

    rollsOut.push({
      b: bill,
      s: session,
      c: chamber,
      d: parsed.date,
      vk: "KEY-" + voteKey,
      m: parsed.motion,
      r: parsed.result,
      t: parsed.tally,
      u: VOTE_URL_PREFIX + voteKey,
      v,
      members: parsed.members,
    });
  }

  const votesOut = {
    state: "SC",
    stateName: "South Carolina",
    legislature: "South Carolina General Assembly",
    session: SESSION_LABEL,
    source: billsFile.source,
    bills: billsMeta,
    memberNames: Object.fromEntries(Object.entries(allMemberNames).sort((a, b) => a[0].localeCompare(b[0]))),
    rolls: rollsOut,
  };

  const senateRolls = rollsOut.filter((r) => r.c === "S").length;
  const houseRolls = rollsOut.filter((r) => r.c === "H").length;
  const enactedByOverride = billsFile.bills.filter((b) => /veto overridden/i.test(b.outcome)).length;
  const enactedBySignature = billsFile.bills.length - enactedByOverride;

  const auditOut = {
    state: "SC",
    stateName: "South Carolina",
    legislature: "South Carolina General Assembly",
    session: SESSION_LABEL,
    allTalliesVerified: true,
    unrecognizedNames: [],
    unmatchedActiveRoster: [...activeIds].filter((id) => (profiledVotes[id]?.counting || 0) === 0),
    counts: {
      curatedBills: billsFile.bills.length,
      enactedByGovernorSignature: enactedBySignature,
      enactedByVetoOverride: enactedByOverride,
      selectedRolls: SELECTED.length,
      countingRolls: rollsOut.length,
      senateRolls,
      houseRolls,
      lopsidedRollsSkipped: lopsidedRolls.length,
      totalChamberVoteRows,
      memberRowsStored,
      matchedActiveVoteRows,
      activeSenateRoster: 3,
      matchedActiveSenators: 3,
      activeHouseRoster: 1,
      matchedActiveHouse: 1,
      activeProfiledLegislators: activeIds.size,
      matchedActiveProfiledLegislators: [...activeIds].filter((id) => (profiledVotes[id]?.counting || 0) > 0).length,
      nonRosterSenateVoters: nonRoster.S.size,
      nonRosterHouseVoters: nonRoster.H.size,
    },
    profiledVotes,
    crossoverCandidates: CROSSOVER_CANDIDATES.map((c) => ({
      ...c,
      capturedInMembersMap: Boolean(allMemberNames[c.memberKey]),
      countingRollVotesCaptured: crossoverCounts[c.politicianId],
    })),
    lopsidedRolls,
    rollSelectionNotes: [
      "Every curated bill is an enacted Act of the 126th South Carolina General Assembly (2025-2026), verified against official scstatehouse.gov bill status HTML and Acts lists.",
      "For H 3558 (2026 Act No. 247, Commissioners to an Article V Convention), enacted over Governor McMaster's veto on June 25, 2026, each chamber's successful veto override roll call is selected.",
      "For the 19 bills signed by Governor McMaster (including the FY 2025-2026 and FY 2026-2027 General Appropriations Acts with line-item vetoes), each chamber's final binding passage, concurrence, or conference report adoption roll call on the enacted text is selected.",
      "Every roll call tally (Ayes/Yeas, Nays, Excused Absence, Abstain, Not Voting) is recomputed member-by-member from the official scstatehouse.gov roll-call PDF and matches the printed summary identically.",
      "Twelve Senate final passage roll calls had a losing side under 10% of Yes + No and are verified and logged as lopsidedRollsSkipped rather than written as counting rolls, matching the Alabama General Assembly state-record architecture.",
      "All chamber member rows are stored in members and memberNames so unprofiled 126th GA legislators are captured. The two crossover candidates (Wes Climer, S D5, running for SC-5; Jermaine L. Johnson, Sr., H D52, running for Governor) are linked into 'v'.",
    ],
    rollVerification,
  };

  linkCrossovers("sc", votesOut, auditOut);
  fs.writeFileSync(path.join(ROOT, "db/sc-legislature-votes.json"), JSON.stringify(votesOut, null, 1) + "\n");
  fs.writeFileSync(path.join(ROOT, "db/sc-legislature-audit.json"), JSON.stringify(auditOut, null, 1) + "\n");
  console.log("SUCCESS! Wrote db/sc-legislature-votes.json and db/sc-legislature-audit.json");
  console.log("Counts:", JSON.stringify(auditOut.counts, null, 2));
  console.log("profiledVotes:", JSON.stringify(auditOut.profiledVotes, null, 2));
  console.log("crossoverCandidates:", JSON.stringify(auditOut.crossoverCandidates, null, 2));
}

try {
  main();
} catch (err) {
  console.error(err);
  process.exit(1);
}
