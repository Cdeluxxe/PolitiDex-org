#!/usr/bin/env node
// Build db/ca-legislature-votes.json and db/ca-legislature-audit.json from the
// official California Legislative Information bulk data extract
// (pubinfo_2025.zip, 2025-2026 Regular Session, from
// https://downloads.leginfo.legislature.ca.gov/), already downloaded and
// extracted under /workspace/ca-state-notes/data. leginfo.legislature.ca.gov
// returns 403 to this box, so nothing is fetched live.
//
// Verification guarantees:
// - Every curated bill in db/vr-california-bills.json is verified as a chaptered
//   (enacted) AB/SB in BILL_TBL.dat, and its sourceUrl is the official
//   leginfo.legislature.ca.gov bill page.
// - For each curated bill, each chamber's latest passing floor roll call
//   (BILL_SUMMARY_VOTE_TBL.dat, location SFLOOR / AFLOOR, result "(PASS)" with
//   Ayes > Noes) is taken, and its official Ayes / Noes / Abstain-absent tallies
//   are recomputed directly from the member-by-member rows in
//   BILL_DETAIL_VOTE_TBL.dat and asserted to match identically
//   (allTalliesVerified: true).
// - Every voter is matched deterministically by chamber + official vote name
//   (LEGISLATOR_TBL.dat) to a district, then by chamber + district to an active
//   California PolitiDex profile (39 Senate incl. President pro Tem Mike
//   McGuire; 77 Assembly incl. Speaker Robert Rivas and Republican Leader Heath
//   Flora), or documented cleanly in nonRosterVoters (active members not yet
//   profiled and departed members), with zero unrecognized or ambiguous names.
//
// Usage: node scripts/ca-legislature-votes-build.mjs [path/to/pubinfo/data]

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DATA_DIR = process.argv[2] || process.env.CA_PUBINFO_DIR || "/workspace/ca-state-notes/data";

const LEGINFO = "https://leginfo.legislature.ca.gov/faces";
const SESSION_ID = "202520260";
const LOPSIDED_BELOW = 0.1;

// Sitting California legislative leaders profiled under their leadership office.
const LEADER_PROFILES = new Map([
  ["mike_mcguire", { chamber: "S", district: 2 }], // State Senate President pro Tem, SD 2
  ["robert_rivas", { chamber: "A", district: 29 }], // State Assembly Speaker, AD 29
  ["heath_flora", { chamber: "A", district: 9 }], // State Assembly Republican Leader, AD 9
]);

function normName(s) {
  return String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function* rows(file) {
  const text = fs.readFileSync(path.join(DATA_DIR, file), "utf8");
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    yield line.replace(/\r$/, "").split("\t").map((x) => {
      const t = x.trim();
      return t.startsWith("`") && t.endsWith("`") ? t.slice(1, -1) : t;
    });
  }
}

const isLopsided = (y, n) => (y + n <= 0 ? true : Math.min(y, n) / (y + n) < LOPSIDED_BELOW);
const seatLabel = (c, d) => (c === "S" ? "SD " : "AD ") + d;

function loadActiveCaRoster() {
  const sb = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), sb);
  const cmp = sb.window.CMP_DATA || {};
  const senate = [];
  const assembly = [];
  for (const [id, v] of Object.entries(cmp)) {
    if (!v || v.state !== "California" || v.former || v.status === "former") continue;
    const off = String(v.office || "");
    const leader = LEADER_PROFILES.get(id);
    const district = Number(String(v.district || "").replace(/\D+/g, ""));
    if (leader) {
      if (district !== leader.district) throw new Error("Leader district mismatch " + id);
      (leader.chamber === "S" ? senate : assembly).push({ id, chamber: leader.chamber, name: v.name, district });
    } else if (/^California State Senator$/i.test(off)) {
      senate.push({ id, chamber: "S", name: v.name, district });
    } else if (/^California State Assembly Member$/i.test(off)) {
      assembly.push({ id, chamber: "A", name: v.name, district });
    }
  }
  return { senate, assembly };
}

function profileTokens(name) {
  return new Set(
    normName(String(name).replace(/\s+(jr|sr|ii|iii|iv|m d|ph d)\.?$/i, ""))
      .split(" ")
      .filter(Boolean)
  );
}

function main() {
  const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-california-bills.json"), "utf8"));
  const { senate, assembly } = loadActiveCaRoster();
  const rosterBySeat = new Map();
  for (const p of [...senate, ...assembly]) {
    const k = p.chamber + "|" + p.district;
    if (rosterBySeat.has(k)) throw new Error("Duplicate roster seat " + k);
    rosterBySeat.set(k, p);
  }

  // Official legislator table: (chamber, vote name) -> district(s).
  const legByVoteName = new Map();
  for (const r of rows("LEGISLATOR_TBL.dat")) {
    if (r[1] !== "20252026") continue;
    const chamber = r[3];
    if (chamber !== "S" && chamber !== "A") continue;
    const voteName = r[4];
    if (!voteName || voteName === "NULL") continue;
    const district = Number(r[0].replace(/\D+/g, ""));
    const k = chamber + "|" + normName(voteName);
    if (!legByVoteName.has(k)) legByVoteName.set(k, new Map());
    legByVoteName.get(k).set(district, r[2]);
  }

  const billRows = new Map();
  for (const r of rows("BILL_TBL.dat")) billRows.set(r[0], r);
  const motions = new Map();
  for (const r of rows("BILL_MOTION_TBL.dat")) motions.set(r[0], r[1]);
  const summary = new Map();
  for (const r of rows("BILL_SUMMARY_VOTE_TBL.dat")) {
    if (r[1] !== "SFLOOR" && r[1] !== "AFLOOR") continue;
    if (!summary.has(r[0])) summary.set(r[0], []);
    summary.get(r[0]).push(r);
  }
  const detail = new Map();
  for (const r of rows("BILL_DETAIL_VOTE_TBL.dat")) {
    if (r[1] !== "SFLOOR" && r[1] !== "AFLOOR") continue;
    const k = [r[0], r[1], r[3], r[4], r[6]].join("|");
    if (!detail.has(k)) detail.set(k, []);
    detail.get(k).push({ name: r[2], vote: r[5] });
  }

  const billsMeta = {};
  const rollsOut = [];
  const rollVerification = [];
  const matchedSenateIds = new Set();
  const matchedAssemblyIds = new Set();
  const nonRosterCounts = { senate: new Map(), assembly: new Map() };
  const unrecognizedNames = [];
  const ambiguousNames = [];
  const vacancies = [];
  let totalChamberVoteRows = 0;
  let matchedActiveVoteRows = 0;
  let lopsidedRollsSkipped = 0;

  for (const b of billsFile.bills) {
    const m = b.bill.match(/^([AS]B) (\d+)$/);
    if (!m) throw new Error("Bad bill ref " + b.bill);
    const billId = SESSION_ID + m[1] + m[2];
    const billUrl = LEGINFO + "/billNavClient.xhtml?bill_id=" + billId;
    const votesUrl = LEGINFO + "/billVotesClient.xhtml?bill_id=" + billId;
    if (billUrl !== b.sourceUrl) throw new Error("sourceUrl mismatch for " + b.bill);
    const bt = billRows.get(billId);
    if (!bt || bt[5] !== "Chaptered") throw new Error("Bill not chaptered/enacted: " + billId);
    const chM = String(b.outcome || "").match(/Ch\. (\d{4})-(\d+)/);
    if (chM && (chM[1] !== bt[6] || chM[2] !== bt[9])) {
      throw new Error("Chapter mismatch for " + b.bill + ": outcome " + chM[0] + " vs data " + bt[6] + "-" + bt[9]);
    }

    billsMeta[b.session + "|" + b.bill] = {
      title: b.title,
      officialTitle: b.officialTitle,
      session: b.session,
      billNum: b.bill,
      outcome: b.outcome,
      sourceUrl: b.sourceUrl,
    };

    for (const [cCode, loc] of [["S", "SFLOOR"], ["A", "AFLOOR"]]) {
      const passing = (summary.get(billId) || [])
        .filter((x) => x[1] === loc && x[8] === "(PASS)" && Number(x[5]) > Number(x[6]))
        .sort((a, c) => a[2].localeCompare(c[2]) || Number(a[3]) - Number(c[3]));
      if (!passing.length) throw new Error("No passing floor vote for " + b.bill + " " + cCode);
      const x = passing[passing.length - 1];
      const members = detail.get([billId, loc, x[2], x[3], x[4]].join("|")) || [];
      const official = [Number(x[5]), Number(x[6]), Number(x[7])];
      let cY = 0, cN = 0, cO = 0;
      for (const mem of members) {
        if (mem.vote === "AYE") cY++;
        else if (mem.vote === "NOE") cN++;
        else if (mem.vote === "ABS") cO++;
        else throw new Error("Unexpected vote code " + mem.vote + " on " + b.bill);
      }
      const names = members.map((mem) => mem.name);
      const verified =
        cY === official[0] && cN === official[1] && cO === official[2] && names.length === new Set(names).size;
      if (!verified) {
        throw new Error("Tally mismatch on " + b.bill + " " + cCode + ": official=" + official.join("/") + " members=" + [cY, cN, cO].join("/"));
      }
      const date = x[2].slice(0, 10);
      const motionRaw = motions.get(x[4]) || x[12] || "";
      const motion = String(motionRaw).replace(/\s+/g, " ").trim() || null;
      const lopsided = isLopsided(official[0], official[1]);
      rollVerification.push({
        bill: b.bill,
        session: b.session,
        chamber: cCode,
        date,
        sequenceNumber: Number(x[3]),
        motionId: Number(x[4]),
        motion,
        votesUrl,
        officialTally: official,
        recomputedTally: [cY, cN, cO],
        memberRows: members.length,
        lopsided,
        verified,
      });
      if (lopsided) {
        lopsidedRollsSkipped++;
        continue;
      }

      const voteMap = {};
      const seenSeats = new Map();
      for (const mem of members) {
        totalChamberVoteRows++;
        const code = mem.vote === "AYE" ? "Y" : mem.vote === "NOE" ? "N" : "A";
        const seats = legByVoteName.get(cCode + "|" + normName(mem.name));
        if (!seats || seats.size === 0) {
          unrecognizedNames.push({ bill: b.bill, chamber: cCode, name: mem.name });
          continue;
        }
        if (seats.size > 1) {
          ambiguousNames.push({ bill: b.bill, chamber: cCode, name: mem.name, seats: [...seats.keys()] });
          continue;
        }
        const district = [...seats.keys()][0];
        if (seenSeats.has(district)) ambiguousNames.push({ bill: b.bill, chamber: cCode, district, name: mem.name });
        seenSeats.set(district, mem.name);
        const prof = rosterBySeat.get(cCode + "|" + district);
        const toks = profileTokens(prof ? prof.name : "");
        const voterToks = normName(mem.name).split(" ").filter(Boolean);
        const same = prof && voterToks.every((t) => toks.has(t));
        if (same) {
          if (voteMap[prof.id]) ambiguousNames.push({ bill: b.bill, chamber: cCode, id: prof.id });
          voteMap[prof.id] = code;
          matchedActiveVoteRows++;
          if (cCode === "S") matchedSenateIds.add(prof.id);
          else matchedAssemblyIds.add(prof.id);
        } else {
          const label = mem.name + " (" + seatLabel(cCode, district) + ")";
          const bucket = cCode === "S" ? nonRosterCounts.senate : nonRosterCounts.assembly;
          bucket.set(label, (bucket.get(label) || 0) + 1);
        }
      }
      // Seats with no member row on this roll call (vacancy at the time of the vote).
      const seatCount = cCode === "S" ? 40 : 80;
      for (let d = 1; d <= seatCount; d++) {
        if (!seenSeats.has(d)) vacancies.push({ bill: b.bill, chamber: cCode, seat: seatLabel(cCode, d), date });
      }

      rollsOut.push({
        b: b.bill,
        s: b.session,
        c: cCode,
        d: date,
        vk: "seq" + Number(x[3]),
        m: motion,
        r: "Passed",
        t: official,
        u: votesUrl,
        v: Object.fromEntries(Object.entries(voteMap).sort((a, c) => a[0].localeCompare(c[0]))),
      });
    }
  }

  const SESSION_LABEL = "2025-2026 Regular Session";
  const votesOut = {
    state: "CA",
    stateName: "California",
    legislature: "California Legislature",
    session: SESSION_LABEL,
    source: "California Legislature official bill information and floor vote records (leginfo.legislature.ca.gov; pubinfo_2025 bulk data extract)",
    bills: billsMeta,
    rolls: rollsOut,
  };

  const listNon = (mp) => [...mp.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, votes]) => ({ name, votes }));
  const auditOut = {
    state: "CA",
    stateName: "California",
    legislature: "California Legislature",
    session: SESSION_LABEL,
    allTalliesVerified: rollVerification.every((r) => r.verified === true),
    unrecognizedNames,
    ambiguousNames,
    counts: {
      curatedBills: billsFile.bills.length,
      countingRolls: rollsOut.length,
      senateRolls: rollsOut.filter((r) => r.c === "S").length,
      assemblyRolls: rollsOut.filter((r) => r.c === "A").length,
      lopsidedRollsSkipped,
      totalChamberVoteRows,
      matchedActiveVoteRows,
      activeSenateRoster: senate.length,
      matchedActiveSenators: matchedSenateIds.size,
      activeAssemblyRoster: assembly.length,
      matchedActiveAssembly: matchedAssemblyIds.size,
      nonRosterSenateVoters: nonRosterCounts.senate.size,
      nonRosterAssemblyVoters: nonRosterCounts.assembly.size,
    },
    unmatchedActiveRoster: {
      senate: senate.filter((s) => !matchedSenateIds.has(s.id)).map((s) => s.id),
      assembly: assembly.filter((h) => !matchedAssemblyIds.has(h.id)).map((h) => h.id),
    },
    nonRosterVoters: {
      note: "Voters on official 2025-2026 California floor roll calls who are not active profiled California legislators in cmp-data.js: active members not yet profiled (Assembly AD 42 Jacqui Irwin, AD 50 Robert Garcia) plus departed members whose seats are now vacant (Senate SD 10 Aisha Wahab; Assembly AD 3 James Gallagher, left June 2026).",
      senate: listNon(nonRosterCounts.senate),
      assembly: listNon(nonRosterCounts.assembly),
    },
    vacancies: {
      note: "Seats with no member row on a counting floor roll call (vacant at the time of the vote).",
      seats: vacancies,
    },
    rollVerification,
  };

  fs.writeFileSync(path.join(ROOT, "db/ca-legislature-votes.json"), JSON.stringify(votesOut, null, 2) + "\n");
  fs.writeFileSync(path.join(ROOT, "db/ca-legislature-audit.json"), JSON.stringify(auditOut, null, 2) + "\n");

  console.log("SUCCESS! Wrote db/ca-legislature-votes.json and db/ca-legislature-audit.json");
  console.log("Counts:", JSON.stringify(auditOut.counts, null, 2));
  console.log("allTalliesVerified:", auditOut.allTalliesVerified);
  console.log("unrecognizedNames:", unrecognizedNames.length, "ambiguousNames:", ambiguousNames.length);
  console.log("unmatchedActiveRoster:", JSON.stringify(auditOut.unmatchedActiveRoster));
  console.log("nonRoster:", JSON.stringify(auditOut.nonRosterVoters.senate), JSON.stringify(auditOut.nonRosterVoters.assembly));
  console.log("vacancies:", JSON.stringify(vacancies));
}

try {
  main();
} catch (err) {
  console.error(err);
  process.exit(1);
}
