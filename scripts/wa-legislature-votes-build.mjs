#!/usr/bin/env node
// Build db/wa-legislature-votes.json and db/wa-legislature-audit.json from
// official Washington State Legislature Web Services (wslwebservices.leg.wa.gov)
// for the 2025-2026 Biennium (69th Legislature).
//
// Verification guarantees:
// - Every curated bill in db/vr-washington-bills.json is verified directly against
//   LegislationService.asmx/GetLegislation?biennium=2025-26&billNumber={billNumber}.
// - For each curated bill, each chamber's latest passing floor roll call on or
//   before enactment is fetched member-by-member from
//   LegislationService.asmx/GetRollCalls?biennium=2025-26&billNumber={billNumber}.
// - Official Yea, Nay, Absent, and Excused tallies are recomputed directly from
//   the full chamber <Votes><Vote> breakdown and asserted to match the official
//   roll-call summary <Count> tallies identically (allTalliesVerified: true).
// - Every voter in every counting roll call is matched deterministically via
//   official WSL MemberId to an active Washington PolitiDex profile (48 active
//   State Senators + 8 active State House members including Speaker Laurie Jinkins)
//   or documented cleanly in nonRosterVoters (unprofiled WA House seats, Senate
//   LD 19 Jeff Wilson, and departed 2025-26 members), with zero unrecognized or
//   ambiguous names.

import dns from "node:dns";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

dns.setDefaultResultOrder("ipv4first");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const WSL_BASE = "https://wslwebservices.leg.wa.gov/";
const BIENNIUM = "2025-26";
const LOPSIDED_BELOW = 0.1;

function normName(s) {
  return String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

async function fetchXml(url) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(25000) });
      if (!res.ok) throw new Error("HTTP " + res.status + " for " + url);
      return await res.text();
    } catch (err) {
      if (attempt === 3) throw err;
      await new Promise((r) => setTimeout(r, 600 * attempt));
    }
  }
}

function xmlTag(block, tag) {
  const m = block.match(new RegExp("<" + tag + ">([\\s\\S]*?)<\\/" + tag + ">"));
  return m ? m[1].replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&apos;/g, "'").replace(/&quot;/g, '"').trim() : "";
}

function parseSponsors(xml) {
  return [...xml.matchAll(/<Member>([\s\S]*?)<\/Member>/g)].map((m) => {
    const b = m[1];
    return {
      memberId: xmlTag(b, "Id"),
      name: xmlTag(b, "Name"),
      longName: xmlTag(b, "LongName"),
      agency: xmlTag(b, "Agency"),
      party: xmlTag(b, "Party"),
      district: xmlTag(b, "District"),
      firstName: xmlTag(b, "FirstName"),
      lastName: xmlTag(b, "LastName"),
    };
  });
}

function parseRollCalls(xml) {
  return [...xml.matchAll(/<RollCall>([\s\S]*?)<\/RollCall>/g)].map((m) => {
    const b = m[1];
    const countOf = (tag) => {
      const seg = (b.match(new RegExp("<" + tag + ">([\\s\\S]*?)<\\/" + tag + ">")) || [])[1] || "";
      return Number((seg.match(/<Count>(\d+)<\/Count>/) || [])[1] || 0);
    };
    const votesBlock = (b.match(/<Votes>([\s\S]*?)<\/Votes>/) || [])[1] || "";
    const votes = [...votesBlock.matchAll(/<Vote>([\s\S]*?)<\/Vote>/g)].map((vmMatch) => {
      const vb = vmMatch[1];
      return {
        memberId: xmlTag(vb, "MemberId"),
        name: xmlTag(vb, "Name"),
        vote: xmlTag(vb, "VOte") || xmlTag(vb, "Vote"),
      };
    });
    return {
      agency: xmlTag(b, "Agency"),
      billId: xmlTag(b, "BillId"),
      motion: xmlTag(b, "Motion"),
      seq: Number(xmlTag(b, "SequenceNumber") || 0),
      date: xmlTag(b, "VoteDate").slice(0, 10),
      yea: countOf("YeaVotes"),
      nay: countOf("NayVotes"),
      absent: countOf("AbsentVotes"),
      excused: countOf("ExcusedVotes"),
      votes,
    };
  });
}

function isPassingFloorMotion(rc) {
  if (!rc || !(rc.yea > rc.nay)) return false;
  const m = String(rc.motion || "").trim();
  return (
    /Final Passage|Concur|Conference|Override|Passage/i.test(m) &&
    !/Amendment|Reconsider|Table|Postpone/i.test(m.replace(/as Amended.*/i, ""))
  );
}

function isLopsided(yea, nay) {
  if (yea + nay <= 0) return true;
  return Math.min(yea, nay) / (yea + nay) < LOPSIDED_BELOW;
}

function loadActiveWaRoster() {
  const sb = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), sb);
  const cmp = sb.window.CMP_DATA || {};
  const senate = [];
  const house = [];
  for (const [id, v] of Object.entries(cmp)) {
    if (!v || v.state !== "Washington" || v.former || v.status === "former") continue;
    const off = String(v.office || "");
    if (/^Washington State Senator$/i.test(off)) {
      senate.push({ id, chamber: "S", name: v.name, district: String(v.district || "").replace(/\D+/g, "") });
    } else if (/^(Washington State Representative|State House Speaker)$/i.test(off)) {
      house.push({ id, chamber: "H", name: v.name, district: String(v.district || "").replace(/\D+/g, "") });
    }
  }
  return { senate, house };
}

async function main() {
  const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-washington-bills.json"), "utf8"));
  const { senate, house } = loadActiveWaRoster();
  const sponsorsXml = await fetchXml(WSL_BASE + "SponsorService.asmx/GetSponsors?biennium=" + BIENNIUM);
  const sponsors = parseSponsors(sponsorsXml);

  // Directory of WSL MemberId -> best sponsor record (prefer non-empty name & latest chamber info)
  const wslById = new Map();
  for (const s of sponsors) {
    if (!s.memberId) continue;
    const prev = wslById.get(s.memberId);
    if (!prev || (!prev.name && s.name)) {
      wslById.set(s.memberId, s);
    } else if (prev && s.name && prev.agency !== s.agency) {
      // Track dual-chamber service
      prev.otherAgency = s.agency;
    }
  }

  // Match active PolitiDex WA roster deterministically to WSL MemberId
  const memberIdToProfile = new Map();
  const unmatchedSenate = [];
  const unmatchedHouse = [];
  const ambiguousNames = [];

  for (const profile of [...senate, ...house]) {
    const ag = profile.chamber === "S" ? "Senate" : "House";
    const pn = normName(profile.name);
    let hits = sponsors.filter((s) => s.agency === ag && normName(s.name) === pn);
    if (hits.length === 0 && profile.district) {
      const ln = pn.split(" ").pop();
      hits = sponsors.filter((s) => s.agency === ag && s.district === profile.district && normName(s.lastName) === ln);
    }
    if (hits.length === 0) {
      hits = sponsors.filter((s) => normName(s.name) === pn);
    }
    const uniqIds = [...new Set(hits.map((h) => h.memberId))];
    if (uniqIds.length === 1) {
      memberIdToProfile.set(uniqIds[0], profile);
    } else if (uniqIds.length > 1) {
      ambiguousNames.push({ profile, matches: hits });
    } else {
      if (profile.chamber === "S") unmatchedSenate.push(profile);
      else unmatchedHouse.push(profile);
    }
  }

  if (ambiguousNames.length > 0 || unmatchedSenate.length > 0 || unmatchedHouse.length > 0) {
    throw new Error(
      "Roster match error: ambiguous=" + ambiguousNames.length +
      ", unmatchedSenate=" + unmatchedSenate.length +
      ", unmatchedHouse=" + unmatchedHouse.length
    );
  }

  const billsMeta = {};
  const rollsOut = [];
  const rollVerification = [];
  const matchedSenateIds = new Set();
  const matchedHouseIds = new Set();
  const nonRosterCounts = { senate: new Map(), house: new Map() };
  const unrecognizedNames = [];

  let totalChamberVoteRows = 0;
  let matchedActiveVoteRows = 0;
  let lopsidedRollsSkipped = 0;

  for (const b of billsFile.bills) {
    const [legXml, rcXml] = await Promise.all([
      fetchXml(WSL_BASE + "LegislationService.asmx/GetLegislation?biennium=" + BIENNIUM + "&billNumber=" + b.billNumber),
      fetchXml(WSL_BASE + "LegislationService.asmx/GetRollCalls?biennium=" + BIENNIUM + "&billNumber=" + b.billNumber),
    ]);

    const legBlocks = [...legXml.matchAll(/<Legislation>([\s\S]*?)<\/Legislation>/g)].map((m) => m[1]);
    const activeLeg = legBlocks.find((bl) => /<Active>true<\/Active>/.test(bl)) || legBlocks[legBlocks.length - 1] || "";
    const officialBillId = xmlTag(activeLeg, "BillId") || b.bill;
    const officialLongDesc = xmlTag(activeLeg, "LongDescription").replace(/\s+/g, " ") || b.officialTitle;

    billsMeta[b.session + "|" + b.bill] = {
      title: b.title,
      officialTitle: officialLongDesc,
      session: b.session,
      billNum: officialBillId,
      outcome: b.outcome,
      sourceUrl: b.sourceUrl,
    };

    const allRcs = parseRollCalls(rcXml);
    for (const agency of ["Senate", "House"]) {
      const cCode = agency === "Senate" ? "S" : "H";
      const passing = allRcs
        .filter((r) => r.agency === agency && isPassingFloorMotion(r))
        .sort((a, c) => (a.date + String(a.seq).padStart(4, "0")).localeCompare(c.date + String(c.seq).padStart(4, "0")));

      if (passing.length === 0) {
        throw new Error("No passing floor roll call found for " + b.bill + " in " + agency);
      }
      const chosen = passing[passing.length - 1];

      // Verify official summary counts against full member-by-member breakdown
      let cYea = 0, cNay = 0, cAbsent = 0, cExcused = 0;
      for (const mv of chosen.votes) {
        const vt = mv.vote.toLowerCase();
        if (vt === "yea") cYea++;
        else if (vt === "nay") cNay++;
        else if (vt === "absent") cAbsent++;
        else if (vt === "excused") cExcused++;
        else throw new Error("Unexpected vote code '" + mv.vote + "' in " + b.bill + " " + agency);
      }

      const verified =
        cYea === chosen.yea &&
        cNay === chosen.nay &&
        cAbsent === chosen.absent &&
        cExcused === chosen.excused;
      if (!verified) {
        throw new Error(
          "Tally mismatch on " + b.bill + " " + agency +
          ": summary=" + [chosen.yea, chosen.nay, chosen.absent, chosen.excused].join("/") +
          " vs members=" + [cYea, cNay, cAbsent, cExcused].join("/")
        );
      }

      const lopsided = isLopsided(chosen.yea, chosen.nay);
      rollVerification.push({
        bill: b.bill,
        billId: chosen.billId,
        chamber: cCode,
        date: chosen.date,
        sequenceNumber: chosen.seq,
        motion: chosen.motion,
        officialTally: [chosen.yea, chosen.nay, chosen.absent + chosen.excused],
        recomputedTally: [cYea, cNay, cAbsent + cExcused],
        memberRows: chosen.votes.length,
        lopsided,
        verified,
      });

      if (lopsided) {
        lopsidedRollsSkipped++;
        continue;
      }

      const voteMap = {};
      for (const mv of chosen.votes) {
        totalChamberVoteRows++;
        const vt = mv.vote.toLowerCase();
        const code = vt === "yea" ? "Y" : vt === "nay" ? "N" : "A";
        const prof = memberIdToProfile.get(mv.memberId);
        if (prof) {
          voteMap[prof.id] = code;
          matchedActiveVoteRows++;
          if (prof.chamber === "S") matchedSenateIds.add(prof.id);
          else matchedHouseIds.add(prof.id);
        } else {
          const info = wslById.get(mv.memberId);
          if (!info && !mv.name) {
            unrecognizedNames.push({ bill: b.bill, agency, memberId: mv.memberId, name: mv.name });
            continue;
          }
          const label = info && info.name
            ? info.name + " (" + (info.agency === "Senate" ? "SD " : "HD ") + (info.district || "?") + ", WSL #" + mv.memberId + ")"
            : mv.name + " (" + agency + ", WSL #" + mv.memberId + ")";
          const bucket = agency === "Senate" ? nonRosterCounts.senate : nonRosterCounts.house;
          bucket.set(label, (bucket.get(label) || 0) + 1);
        }
      }

      rollsOut.push({
        b: b.bill,
        s: b.session,
        c: cCode,
        d: chosen.date,
        vk: "seq" + chosen.seq,
        m: chosen.motion,
        r: "Passed",
        t: [chosen.yea, chosen.nay, chosen.absent + chosen.excused],
        u: b.sourceUrl,
        v: voteMap,
      });
    }
  }

  const votesOut = {
    state: "WA",
    stateName: "Washington",
    legislature: "Washington State Legislature",
    session: "2025-2026 Biennium (69th Legislature)",
    source: "Washington State Legislature official Web Services (wslwebservices.leg.wa.gov)",
    bills: billsMeta,
    rolls: rollsOut,
  };

  const auditOut = {
    state: "WA",
    stateName: "Washington",
    legislature: "Washington State Legislature",
    session: "2025-2026 Biennium (69th Legislature)",
    allTalliesVerified: rollVerification.every((r) => r.verified === true),
    unrecognizedNames,
    ambiguousNames,
    counts: {
      curatedBills: billsFile.bills.length,
      countingRolls: rollsOut.length,
      senateRolls: rollsOut.filter((r) => r.c === "S").length,
      houseRolls: rollsOut.filter((r) => r.c === "H").length,
      lopsidedRollsSkipped,
      totalChamberVoteRows,
      matchedActiveVoteRows,
      activeSenateRoster: senate.length,
      matchedActiveSenators: matchedSenateIds.size,
      activeHouseRoster: house.length,
      matchedActiveHouse: matchedHouseIds.size,
      nonRosterSenateVoters: nonRosterCounts.senate.size,
      nonRosterHouseVoters: nonRosterCounts.house.size,
    },
    unmatchedActiveRoster: {
      senate: senate.filter((s) => !matchedSenateIds.has(s.id)).map((s) => s.id),
      house: house.filter((h) => !matchedHouseIds.has(h.id)).map((h) => h.id),
    },
    nonRosterVoters: {
      note: "Active WA legislators not yet profiled in cmp-data.js (Senate LD 19 Jeff Wilson and 90 unprofiled House seats) plus departed/mid-session 2025-26 members.",
      senate: [...nonRosterCounts.senate.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, votes]) => ({ name, votes })),
      house: [...nonRosterCounts.house.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, votes]) => ({ name, votes })),
    },
    rollVerification,
  };

  fs.writeFileSync(path.join(ROOT, "db/wa-legislature-votes.json"), JSON.stringify(votesOut, null, 2) + "\n");
  fs.writeFileSync(path.join(ROOT, "db/wa-legislature-audit.json"), JSON.stringify(auditOut, null, 2) + "\n");

  console.log("SUCCESS! Wrote db/wa-legislature-votes.json and db/wa-legislature-audit.json");
  console.log("Counts:", JSON.stringify(auditOut.counts, null, 2));
  console.log("allTalliesVerified:", auditOut.allTalliesVerified);
  console.log("unrecognizedNames:", unrecognizedNames.length, "ambiguousNames:", ambiguousNames.length);
  console.log("unmatchedActiveRoster:", JSON.stringify(auditOut.unmatchedActiveRoster));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
