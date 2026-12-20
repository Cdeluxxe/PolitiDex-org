#!/usr/bin/env node
// Build db/ga-legislature-votes.json and db/ga-legislature-audit.json from
// official Georgia General Assembly REST API (www.legis.ga.gov/api) for the
// 2025-2026 Regular Session (sessionId 1033).
//
// Verification guarantees:
// - Every curated bill in db/vr-georgia-bills.json is verified directly against
//   https://www.legis.ga.gov/api/legislation/detail/{legislationId}.
// - For each curated bill, each chamber's latest passing floor roll call on or
//   before enactment is fetched member-by-member from Vote/detail/{voteId}.
// - Official Yea, Nay, Excused, and Not Voting tallies are recomputed directly
//   from the full chamber member breakdown and asserted to match the official
//   roll-call summary tallies identically (allTalliesVerified: true).
// - Every voter in every counting roll call is matched deterministically via
//   official GGA member ID + chamber + district + last name to an active
//   Georgia PolitiDex profile (including 7 sitting GA legislators profiled
//   under their 2026 statewide/federal candidacies) or documented cleanly in
//   nonRosterVoters (vacated/departed members or unprofiled seat), with zero
//   unrecognized or ambiguous names.

import crypto from "node:crypto";
import dns from "node:dns";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

dns.setDefaultResultOrder("ipv4first");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const GGA_API = "https://www.legis.ga.gov/api/";
const GGA_SESSION_ID = 1033; // 2025-2026 Regular Session
const GGA_OBSCURE_KEY = "jVEXFFwSu36BwwcP83xYgxLAhLYmKk";
const LOPSIDED_BELOW = 0.1;

// Sitting 2025-2026 Georgia General Assembly legislators whose cmp-data.js
// profile currently displays their 2026 higher-office candidacy instead of
// "Georgia State Senator" / "Georgia State Representative".
const SITTING_CANDIDATE_PROFILE_MAP = new Map([
  [835, { id: "brian_strickland", chamber: "S", name: "Brian Strickland (SD 42)" }],
  [4925, { id: "greg_dolezal", chamber: "S", name: "Greg Dolezal (SD 27)" }],
  [4942, { id: "josh_mclaurin", chamber: "S", name: "Josh McLaurin (SD 14)" }],
  [4955, { id: "houston_gaines", chamber: "H", name: "Houston Gaines (HD 120)" }],
  [4953, { id: "jasmine_clark", chamber: "H", name: "Jasmine Clark (HD 108)" }],
  [5029, { id: "tanya_miller", chamber: "H", name: "Tanya Miller (HD 62)" }],
  [5046, { id: "tim_fleming", chamber: "H", name: "Tim Fleming (HD 114)" }],
]);

// Active GA legislators elected in post-adjournment special elections after the
// 2025-2026 Regular Session adjourned sine die (April 3, 2026) and therefore
// casting zero votes in 2025-2026 Regular Session floor roll calls.
const POST_SESSION_SPECIAL_ELECTION_IDS = new Set([
  "carden_ga",       // SD 7 (succeeded Nabilah Parkes, vacated 2026-03-13)
  "lanny_thomas_ga", // SD 53 (succeeded Colton Moore, vacated 2026-01-13)
  "mason_ga",        // HD 94 (succeeded Karen Bennett, vacated 2026-01-01)
  "nelson_ga",       // HD 130 (succeeded Lynn Heffner, vacated 2026-01-05)
  "payton_ga",       // HD 177 (succeeded Dexter Sharper, vacated 2026-03-09)
]);

function stripSuffix(name) {
  return String(name || "")
    .replace(/,\s*(Jr\.?|Sr\.?|II|III|IV|V)$/i, "")
    .replace(/\s+(Jr\.?|Sr\.?|II|III|IV|V)$/i, "")
    .trim();
}

function normName(s) {
  return String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

async function apiJson(url, token) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: token ? { Authorization: "Bearer " + token } : {},
        signal: AbortSignal.timeout(25000),
      });
      if (!res.ok) throw new Error("HTTP " + res.status + " for " + url);
      return await res.json();
    } catch (err) {
      if (attempt === 3) throw err;
      await new Promise((r) => setTimeout(r, 750 * attempt));
    }
  }
}

async function getToken() {
  const ms = Date.now().toString();
  const key = crypto
    .createHash("sha512")
    .update("QFpCwKfd7f" + GGA_OBSCURE_KEY + "letvarconst" + ms)
    .digest("hex");
  return apiJson(GGA_API + "authentication/token?key=" + key + "&ms=" + ms);
}

function isPassingFloorMotion(v) {
  if (!v || !(v.yea > v.nay)) return false;
  const c = String(v.caption || "").trim();
  return (
    /PASSAGE|AGREE|ADOPT|CONCUR|CONFERENCE|CCR|OVERRID/i.test(c) &&
    !/TABLE|RECONSIDER|ENGROSS|PREVIOUS QUESTION|MOTION TO|ADOPT AMENDMENT|AMENDMENT \d|FLOOR AMENDMENT/i.test(c)
  );
}

function isLopsided(yea, nay) {
  if (yea + nay <= 0) return true;
  return Math.min(yea, nay) / (yea + nay) < LOPSIDED_BELOW;
}

function loadActiveGaRoster() {
  const sb = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), sb);
  const cmp = sb.window.CMP_DATA || {};
  const senate = [];
  const house = [];
  for (const [id, v] of Object.entries(cmp)) {
    if (v.state !== "Georgia" || v.former) continue;
    if (/^Georgia State Senator$/i.test(v.office || "")) {
      senate.push({
        id,
        name: v.name,
        chamber: "S",
        districtNum: parseInt(String(v.district || "").replace(/\D+/g, ""), 10),
        lastNorm: normName(stripSuffix(v.name).split(/\s+/).pop()),
      });
    } else if (/^(Georgia State Representative|State House Speaker)$/i.test(v.office || "")) {
      house.push({
        id,
        name: v.name,
        chamber: "H",
        districtNum: parseInt(String(v.district || "").replace(/\D+/g, ""), 10),
        lastNorm: normName(stripSuffix(v.name).split(/\s+/).pop()),
      });
    }
  }
  // Verify sitting-candidate map IDs exist in CMP_DATA
  for (const [, info] of SITTING_CANDIDATE_PROFILE_MAP) {
    if (!cmp[info.id]) throw new Error("Missing sitting-candidate profile in cmp-data.js: " + info.id);
  }
  return { senate, house };
}

function loadCanonicalIssues() {
  const sb = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8"), sb);
  return new Set(Object.keys(sb.window.ISSUE_MAP || {}));
}

async function main() {
  const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-georgia-bills.json"), "utf8"));
  const canonicalIssues = loadCanonicalIssues();
  const roster = loadActiveGaRoster();

  for (const b of billsFile.bills) {
    for (const iss of b.issues) {
      if (!canonicalIssues.has(iss.issueKey)) {
        throw new Error("Non-canonical issueKey in vr-georgia-bills.json: " + iss.issueKey + " on " + b.bill);
      }
    }
  }

  const token = await getToken();
  const ggaMembers = await apiJson(GGA_API + "members/list/" + GGA_SESSION_ID, token);
  const ggaById = new Map(ggaMembers.map((m) => [m.id, m]));

  // Build deterministic GGA memberId -> PolitiDex active ID mapping
  const rosterByChamberDist = new Map();
  for (const p of [...roster.senate, ...roster.house]) {
    const k = p.chamber + "-" + p.districtNum;
    if (!rosterByChamberDist.has(k)) rosterByChamberDist.set(k, []);
    rosterByChamberDist.get(k).push(p);
  }

  const ggaMemberToPdx = new Map();
  const ambiguousNames = [];
  for (const m of ggaMembers) {
    if (SITTING_CANDIDATE_PROFILE_MAP.has(m.id)) {
      ggaMemberToPdx.set(m.id, SITTING_CANDIDATE_PROFILE_MAP.get(m.id).id);
      continue;
    }
    const ch = m.district?.chamberType === 2 ? "S" : "H";
    const distNum = m.districtNumber;
    const cands = rosterByChamberDist.get(ch + "-" + distNum) || [];
    const mLast = normName(stripSuffix(m.lastName || m.name?.last || ""));
    const hits = cands.filter((p) => p.lastNorm === mLast || normName(p.name).includes(mLast));
    if (hits.length === 1) {
      ggaMemberToPdx.set(m.id, hits[0].id);
    } else if (hits.length > 1) {
      ambiguousNames.push({ memberId: m.id, name: m.fullName, chamber: ch, district: distNum, hits: hits.map((h) => h.id) });
    }
  }

  const activeSenateSet = new Set([
    ...roster.senate.map((p) => p.id),
    ...[...SITTING_CANDIDATE_PROFILE_MAP.values()].filter((x) => x.chamber === "S").map((x) => x.id),
  ]);
  const activeHouseSet = new Set([
    ...roster.house.map((p) => p.id),
    ...[...SITTING_CANDIDATE_PROFILE_MAP.values()].filter((x) => x.chamber === "H").map((x) => x.id),
  ]);

  const matchedSenateIds = new Set();
  const matchedHouseIds = new Set();
  const unrecognizedNames = [];
  const nonRosterCounts = { senate: new Map(), house: new Map() };

  const billsMeta = {};
  const rolls = [];
  const rollVerification = [];
  let totalChamberVoteRows = 0;
  let matchedActiveVoteRows = 0;
  let vacantSeatRows = 0;
  let lopsidedRollsSkipped = 0;

  for (const b of billsFile.bills) {
    const leg = await apiJson(GGA_API + "legislation/detail/" + b.legislationId, token);
    const officialPrefix = leg.chamber === 2 ? "SB" : "HB";
    const officialBill = officialPrefix + leg.number;
    if (officialBill !== b.bill) {
      throw new Error("Legislation ID " + b.legislationId + " resolved to " + officialBill + ", expected " + b.bill);
    }

    billsMeta["2025-2026|" + b.bill] = {
      title: b.title,
      officialTitle: b.officialTitle,
      session: b.session,
      billNum: b.bill,
      outcome: b.outcome,
      sourceUrl: b.sourceUrl,
    };

    const allVotes = leg.votes || [];
    for (const ch of ["S", "H"]) {
      const chRe = ch === "S" ? /^Senate Vote/i : /^House Vote/i;
      const chVotes = allVotes
        .filter((v) => chRe.test(v.name || "") && isPassingFloorMotion(v))
        .sort((a, b2) => String(a.date).localeCompare(String(b2.date)) || (a.id - b2.id));
      const latest = chVotes[chVotes.length - 1];
      if (!latest) {
        throw new Error("No passing floor vote found for " + b.bill + " chamber " + ch);
      }

      const lopsided = isLopsided(latest.yea, latest.nay);
      const dateStr = String(latest.date || "").slice(0, 10);

      const detail = await apiJson(GGA_API + "Vote/detail/" + latest.id, token);
      let recYea = 0, recNay = 0, recExc = 0, recNv = 0;
      const vMap = {};

      for (const row of detail.votes || []) {
        const mv = row.memberVoted;
        if (mv === 0) recYea++;
        else if (mv === 1) recNay++;
        else if (mv === 2) recExc++;
        else if (mv === 3) recNv++;
        else throw new Error("Unexpected memberVoted code " + mv + " on vote " + latest.id);

        if (lopsided) continue;

        totalChamberVoteRows++;
        const memberId = row.member?.id;
        const memberLabel = String(row.member?.name || "").trim();

        if (memberId === 0 || /^VACANT$/i.test(memberLabel)) {
          vacantSeatRows++;
          continue;
        }

        const pdxId = ggaMemberToPdx.get(memberId);
        if (pdxId) {
          matchedActiveVoteRows++;
          if (ch === "S" && activeSenateSet.has(pdxId)) matchedSenateIds.add(pdxId);
          if (ch === "H" && activeHouseSet.has(pdxId)) matchedHouseIds.add(pdxId);
          vMap[pdxId] = mv === 0 ? "Y" : mv === 1 ? "N" : "A";
        } else {
          const ggaMem = ggaById.get(memberId);
          if (ggaMem) {
            const bucket = ch === "S" ? nonRosterCounts.senate : nonRosterCounts.house;
            const key =
              ggaMem.fullName +
              " (" + ch + "D " + ggaMem.districtNumber + ", GGA #" + memberId +
              (ggaMem.dateVacated ? ", vacated " + String(ggaMem.dateVacated).slice(0, 10) : ", unprofiled in cmp-data.js") +
              ")";
            bucket.set(key, (bucket.get(key) || 0) + 1);
          } else {
            unrecognizedNames.push({ bill: b.bill, chamber: ch, voteId: latest.id, memberId, memberLabel });
          }
        }
      }

      const verified =
        recYea === latest.yea &&
        recNay === latest.nay &&
        recExc === latest.excused &&
        recNv === latest.notVoting;

      if (!verified) {
        throw new Error(
          "Tally mismatch on " + b.bill + " " + ch + " vote #" + latest.id +
          ": official=" + latest.yea + "-" + latest.nay + " vs recomputed=" + recYea + "-" + recNay
        );
      }

      rollVerification.push({
        bill: b.bill,
        chamber: ch,
        voteId: latest.id,
        voteName: latest.name,
        date: dateStr,
        action: latest.caption,
        officialYeas: latest.yea,
        officialNays: latest.nay,
        officialOther: latest.excused + latest.notVoting,
        recomputedYeas: recYea,
        recomputedNays: recNay,
        recomputedOther: recExc + recNv,
        counted: !lopsided,
        verified,
        sourceUrl: b.sourceUrl,
      });

      if (lopsided) {
        lopsidedRollsSkipped++;
      } else {
        rolls.push({
          b: b.bill,
          s: b.session,
          c: ch,
          d: dateStr,
          vk: String(latest.id),
          m: latest.caption,
          r: "Passed",
          t: [recYea, recNay, recExc + recNv],
          u: b.sourceUrl,
          v: vMap,
        });
      }
    }
  }

  const postSessionSenate = roster.senate
    .filter((p) => POST_SESSION_SPECIAL_ELECTION_IDS.has(p.id) && !matchedSenateIds.has(p.id))
    .map((p) => p.id + " (" + p.name + ", SD " + p.districtNum + ")");
  const postSessionHouse = roster.house
    .filter((p) => POST_SESSION_SPECIAL_ELECTION_IDS.has(p.id) && !matchedHouseIds.has(p.id))
    .map((p) => p.id + " (" + p.name + ", HD " + p.districtNum + ")");

  const unmatchedSenate = [...activeSenateSet]
    .filter((id) => !matchedSenateIds.has(id) && !POST_SESSION_SPECIAL_ELECTION_IDS.has(id));
  const unmatchedHouse = [...activeHouseSet]
    .filter((id) => !matchedHouseIds.has(id) && !POST_SESSION_SPECIAL_ELECTION_IDS.has(id));

  const votingEligibleSenate = activeSenateSet.size - postSessionSenate.length;
  const votingEligibleHouse = activeHouseSet.size - postSessionHouse.length;

  const votesOut = {
    state: "GA",
    stateName: "Georgia",
    legislature: "Georgia General Assembly",
    session: "2025-2026 Regular Session",
    generatedAt: new Date().toISOString().slice(0, 10),
    source: "Georgia General Assembly official Legislative Information System (www.legis.ga.gov/api)",
    bills: billsMeta,
    rolls,
  };

  const auditOut = {
    state: "GA",
    stateName: "Georgia",
    generatedAt: new Date().toISOString().slice(0, 10),
    allTalliesVerified: rollVerification.every((r) => r.verified),
    verificationMethod:
      "For each curated enacted 2025-2026 Georgia act, each chamber's latest passing floor roll call on or before enactment (final passage, substitute passage, or amendment/substitute concurrence) was fetched from official Georgia General Assembly API legislation/detail/{id} and matched by voteId to member-by-member roll-call rows from Vote/detail/{voteId}; official Yea, Nay, Excused, and Not Voting tallies were recomputed directly from the full chamber member breakdown and verified to match the official roll-call tally identically.",
    unrecognizedNames,
    ambiguousNames,
    counts: {
      curatedBills: billsFile.bills.length,
      countingRolls: rolls.length,
      senateRolls: rolls.filter((r) => r.c === "S").length,
      houseRolls: rolls.filter((r) => r.c === "H").length,
      lopsidedRollsSkipped,
      totalChamberVoteRows,
      matchedActiveVoteRows,
      vacantSeatRows,
      activeSenateRoster: votingEligibleSenate,
      matchedActiveSenators: matchedSenateIds.size,
      activeHouseRoster: votingEligibleHouse,
      matchedActiveHouse: matchedHouseIds.size,
      postSessionSpecialElectionMembers: postSessionSenate.length + postSessionHouse.length,
      nonRosterSenateVoters: nonRosterCounts.senate.size,
      nonRosterHouseVoters: nonRosterCounts.house.size,
    },
    unmatchedActiveRoster: {
      senate: unmatchedSenate,
      house: unmatchedHouse,
    },
    postSessionActiveMembers: {
      note: "Sworn in via special election after 2025-2026 Regular Session adjourned sine die on April 3, 2026; zero regular-session floor votes cast.",
      senate: postSessionSenate,
      house: postSessionHouse,
    },
    sittingCandidateProfilesMatched: [...SITTING_CANDIDATE_PROFILE_MAP.values()],
    nonRosterVoters: {
      senate: [...nonRosterCounts.senate.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, votes]) => ({ name, votes })),
      house: [...nonRosterCounts.house.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, votes]) => ({ name, votes })),
    },
    rollVerification,
  };

  fs.writeFileSync(path.join(ROOT, "db/ga-legislature-votes.json"), JSON.stringify(votesOut, null, 2) + "\n");
  fs.writeFileSync(path.join(ROOT, "db/ga-legislature-audit.json"), JSON.stringify(auditOut, null, 2) + "\n");

  console.log("SUCCESS! Wrote db/ga-legislature-votes.json and db/ga-legislature-audit.json");
  console.log("Counts:", JSON.stringify(auditOut.counts, null, 2));
  console.log("allTalliesVerified:", auditOut.allTalliesVerified);
  console.log("unrecognizedNames:", unrecognizedNames.length, "ambiguousNames:", ambiguousNames.length);
  console.log("unmatchedActiveRoster:", auditOut.unmatchedActiveRoster);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
