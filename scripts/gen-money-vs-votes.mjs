#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// gen-money-vs-votes.mjs — build /money-vs-votes.json (site root)
// ───────────────────────────────────────────────────────────────────────────
// Connects three official primary-source datasets for members of Congress:
//   1. FEC bulk PAC-to-candidate contributions (itpas2.txt type 24K, non-memo,
//      non-earmark, matching scripts/fec-core.mjs) + committee master (cm.txt).
//   2. U.S. Senate LDA quarterly lobbying reports (lda.gov/api/v1/filings/,
//      deduped by filing_uuid and latest amendment per registrant/client/year/
//      quarter, aligned with scripts/gen-lda-lobbying.mjs & lda-bill-core.mjs).
//   3. Official House/Senate roll-call votes from PolitiDex's voting record.
//
// DATA HONESTY RULES:
//   · LDA filings list bills lobbied on, NOT a support/oppose position.
//   · A vote counts toward a member's Money vs. Votes percentage ONLY when a
//     PAC donor organization BOTH lobbied on the bill in LDA filings AND has a
//     verified primary-source position (press release, letter, testimony, or
//     key-vote notice) with a URL in db/money-vs-votes-positions.json.
//   · Otherwise the group is shown as "Lobbied, position not stated" (unscored).
//   · If donor-linked groups took opposite documented positions on the same
//     bill, that vote is marked "Donors split" and left unscored.
//   · Members with fewer than MIN_SCORED_VOTES (5) scored votes show
//     "Not enough data yet" instead of a percentage.
//   · Never enters or modifies the Word vs. Action score.
//
// Usage:
//   node scripts/gen-money-vs-votes.mjs --from-cache /tmp/fec-cache
//   node scripts/gen-money-vs-votes.mjs --check
// ═══════════════════════════════════════════════════════════════════════════
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const POSITIONS_PATH = "db/money-vs-votes-positions.json";
const FEC_IDS_PATH = "db/person-fec-ids.json";
const OUT_PATH = "money-vs-votes.json";

export const MIN_SCORED_VOTES = 5;
export const DISCLAIMER = "Shows alignment, not proof of influence.";

const DEFAULT_PILOTS = [
  { pid: "jon_ossoff",    name: "Jon Ossoff",              chamber: "Senate", state: "GA", party: "D" },
  { pid: "lee",           name: "Mike Lee",                chamber: "Senate", state: "UT", party: "R" },
  { pid: "cruz",          name: "Ted Cruz",                chamber: "Senate", state: "TX", party: "R" },
  { pid: "haley_stevens", name: "Haley Stevens",           chamber: "House",  state: "MI", party: "D" },
  { pid: "omar",          name: "Ilhan Omar",              chamber: "House",  state: "MN", party: "D" },
  { pid: "aoc",           name: "Alexandria Ocasio-Cortez", chamber: "House", state: "NY", party: "D" },
  { pid: "jeffries",      name: "Hakeem Jeffries",         chamber: "House",  state: "NY", party: "D" },
];

export function billCitationRegex(num) {
  const m = /^(H\.R\.|S\.|H\.J\.Res\.|S\.J\.Res\.)\s*(\d+)$/.exec(String(num || "").trim());
  if (!m) return /$^/;
  const pref = m[1]
    .replace("H.R.", "H\\.?\\s*R\\.?")
    .replace("H.J.Res.", "H\\.?\\s*J\\.?\\s*Res\\.?")
    .replace("S.J.Res.", "S\\.?\\s*J\\.?\\s*Res\\.?")
    .replace("S.", "S\\.?");
  return new RegExp("\\b" + pref + "\\s*" + m[2] + "\\b", "i");
}

export function congressYears(congress) {
  const start = 1789 + (Number(congress) - 1) * 2;
  return [start, start + 1];
}

export function periodLabel(p) {
  return String(p || "")
    .replace("first_quarter", "Q1")
    .replace("second_quarter", "Q2")
    .replace("third_quarter", "Q3")
    .replace("fourth_quarter", "Q4");
}

export function scoreVote(vote, donorGroups) {
  // vote: "yea" | "nay"
  const documented = donorGroups.filter((g) => g.position === "support" || g.position === "oppose");
  if (!documented.length) {
    return { voteScored: false, voteMatched: null, donorsSplit: false, reason: "position_not_stated" };
  }
  const dirs = new Set(documented.map((g) => g.position));
  if (dirs.size > 1) {
    return { voteScored: false, voteMatched: null, donorsSplit: true, reason: "donors_split" };
  }
  const dir = [...dirs][0];
  const matched = (dir === "support" && vote === "yea") || (dir === "oppose" && vote === "nay");
  return { voteScored: true, voteMatched: matched, donorsSplit: false, reason: matched ? "matched" : "opposite" };
}

export function buildDataset({ pilots, fecIds, positionsSeed, pacsByPid, votesByPid, donorsLda, asOf }) {
  const orgs = positionsSeed.orgs || {};
  const posMap = positionsSeed.positions || {};

  // Build org lookup by cmteId
  const orgByCmte = new Map();
  for (const [orgKey, o] of Object.entries(orgs)) {
    if (o.cmteId) orgByCmte.set(o.cmteId, { orgKey, ...o });
  }

  // Index all voted bills across pilots (118th & 119th Congress, non-amendment, mapped to issues)
  const billMeta = new Map();
  const memberVotesByBill = new Map(); // billKey -> { [pid]: "yea"|"nay" }

  for (const p of pilots) {
    const items = votesByPid[p.pid] || [];
    for (const it of items) {
      if (it.kind !== "vote" || it.isAmendment) continue;
      if (!/^(H\.R\.|S\.|H\.J\.Res\.|S\.J\.Res\.)/.test(it.number || "")) continue;
      if (it.congress < 118) continue;
      if (it.position !== "yea" && it.position !== "nay") continue;
      const issues = (it.issues || []).map((x) => x.issueKey).filter(Boolean);
      if (!issues.length) continue;
      const billKey = it.congress + "|" + it.number;
      const cur = billMeta.get(billKey) || {
        billKey,
        congress: it.congress,
        number: it.number,
        title: it.title || it.number,
        date: (it.date || "").slice(0, 10),
        issues: new Set(),
      };
      for (const ik of issues) cur.issues.add(ik);
      if (!cur.title && it.title) cur.title = it.title;
      billMeta.set(billKey, cur);

      const mv = memberVotesByBill.get(billKey) || {};
      if (!mv[p.pid] || !it.isProcedural) mv[p.pid] = it.position;
      memberVotesByBill.set(billKey, mv);
    }
  }

  // For each bill, find every org in donorsLda that filed an LD-2 report naming that bill in that Congress
  const billLdaGroups = new Map(); // billKey -> Map<orgKey, { orgKey, ..., filings, totalAmount, position, positionLabel, positionUrl }>
  for (const [billKey, bm] of billMeta.entries()) {
    const re = billCitationRegex(bm.number);
    const [y1, y2] = congressYears(bm.congress);
    const gMap = new Map();
    for (const [orgKey, d] of Object.entries(donorsLda || {})) {
      const orgMeta = orgs[orgKey];
      if (!orgMeta) continue;
      const matchedFilings = (d.filings || []).filter(
        (f) => f.year >= y1 && f.year <= y2 && (f.activities || []).some((a) => re.test(a.text))
      );
      if (!matchedFilings.length) continue;
      const totalAmount = matchedFilings.reduce((s, f) => s + (Number(f.income) || Number(f.expenses) || 0), 0);
      const docPos = (posMap[billKey] || {})[orgKey] || null;
      gMap.set(orgKey, {
        orgKey,
        name: orgMeta.name,
        industry: orgMeta.industry,
        cmteId: orgMeta.cmteId,
        fecUrl: "https://www.fec.gov/data/committee/" + orgMeta.cmteId + "/",
        ldaReports: matchedFilings.length,
        ldaAmount: totalAmount,
        ldaFilings: matchedFilings.slice(0, 6).map((f) => ({
          year: f.year,
          period: periodLabel(f.period),
          amount: f.income ?? f.expenses ?? null,
          registrant: f.registrant || "",
          url: f.url,
        })),
        position: docPos ? docPos.position : "unstated",
        positionLabel: docPos ? docPos.label : "Lobbied, position not stated",
        positionDate: docPos ? docPos.date : null,
        positionUrl: docPos ? docPos.url : null,
      });
    }
    if (gMap.size > 0) billLdaGroups.set(billKey, gMap);
  }

  // Build members map
  const members = {};
  for (const p of pilots) {
    const pacData = pacsByPid[p.pid] || { totalPacs: 0, totalPacDollars: 0, allPacs: [] };
    const pacByCmte = new Map();
    for (const r of pacData.allPacs || []) pacByCmte.set(r.cmteId, r);

    const fecRec = fecIds[p.pid] || { bioguide: null, fec: [] };
    const primaryFec = (fecRec.fec || []).find((id) => (p.chamber === "Senate" ? id.startsWith("S") : id.startsWith("H"))) || (fecRec.fec || [])[0] || null;

    // Top 10 PAC donors overall (from FEC bulk data)
    const topDonors = (pacData.allPacs || []).slice(0, 10).map((r) => {
      const known = orgByCmte.get(r.cmteId);
      return {
        cmteId: r.cmteId,
        name: known ? known.name : (r.org || r.name),
        pacName: r.name,
        industry: known ? known.industry : null,
        total: r.total,
        cycles: r.cycles,
        fecUrl: "https://www.fec.gov/data/committee/" + r.cmteId + "/",
        trackedLobbyingOrg: !!known,
      };
    });

    // Vote-by-vote donor-linked lobbying
    const memberVotes = [];
    const topicsSet = new Set();
    let scoredVotes = 0, matchedVotes = 0, oppositeVotes = 0, unscoredVotes = 0, splitVotes = 0;

    for (const [billKey, gMap] of billLdaGroups.entries()) {
      const mv = memberVotesByBill.get(billKey) || {};
      const vote = mv[p.pid];
      if (!vote) continue;

      const donorGroups = [];
      for (const g of gMap.values()) {
        const pacHit = pacByCmte.get(g.cmteId);
        if (!pacHit || pacHit.total <= 0) continue;
        const gMatched =
          g.position === "support" ? vote === "yea" :
          g.position === "oppose"  ? vote === "nay" : null;
        donorGroups.push({
          orgKey: g.orgKey,
          name: g.name,
          industry: g.industry,
          cmteId: g.cmteId,
          fecUrl: g.fecUrl,
          donated: pacHit.total,
          cycles: pacHit.cycles,
          ldaReports: g.ldaReports,
          ldaAmount: g.ldaAmount,
          ldaFilingUrl: g.ldaFilings[0]?.url || null,
          position: g.position,
          positionLabel: g.positionLabel,
          positionUrl: g.positionUrl,
          matched: gMatched,
        });
      }
      if (!donorGroups.length) continue;

      donorGroups.sort((a, b) => (a.position === "unstated" ? 1 : 0) - (b.position === "unstated" ? 1 : 0) || b.donated - a.donated);

      const bm = billMeta.get(billKey);
      const issues = [...bm.issues].sort();
      for (const ik of issues) topicsSet.add(ik);

      const sc = scoreVote(vote, donorGroups);
      if (sc.voteScored) {
        scoredVotes++;
        if (sc.voteMatched) matchedVotes++;
        else oppositeVotes++;
      } else {
        unscoredVotes++;
        if (sc.donorsSplit) splitVotes++;
      }

      memberVotes.push({
        billKey,
        congress: bm.congress,
        number: bm.number,
        title: bm.title,
        date: bm.date,
        vote,
        issues,
        voteScored: sc.voteScored,
        voteMatched: sc.voteMatched,
        donorsSplit: sc.donorsSplit,
        reason: sc.reason,
        donorGroups,
      });
    }

    memberVotes.sort((a, b) => (b.voteScored ? 1 : 0) - (a.voteScored ? 1 : 0) || b.date.localeCompare(a.date));

    const hasEnoughData = scoredVotes >= MIN_SCORED_VOTES;
    const matchPct = hasEnoughData ? Math.round((matchedVotes / scoredVotes) * 100) : null;

    members[p.pid] = {
      pid: p.pid,
      name: p.name,
      chamber: p.chamber,
      state: p.state,
      party: p.party,
      bioguide: fecRec.bioguide || null,
      fecCandidateIds: fecRec.fec || [],
      fecUrl: primaryFec ? "https://www.fec.gov/data/candidate/" + primaryFec + "/" : null,
      pacSummary: {
        cycles: ["2024", "2026"],
        totalPacs: pacData.totalPacs,
        totalDollars: pacData.totalPacDollars,
      },
      topDonors,
      scoredVotes,
      matchedVotes,
      oppositeVotes,
      unscoredVotes,
      splitVotes,
      matchPct,
      hasEnoughData,
      topicsWithLobbying: [...topicsSet].sort(),
      votes: memberVotes,
    };
  }

  // Build bills index (unified for /b/ pages and Compass)
  const bills = {};
  for (const [billKey, gMap] of billLdaGroups.entries()) {
    const bm = billMeta.get(billKey);
    const groups = [...gMap.values()].sort(
      (a, b) => (a.position === "unstated" ? 1 : 0) - (b.position === "unstated" ? 1 : 0) || b.ldaAmount - a.ldaAmount
    );
    const totalReportedLdaSpend = groups.reduce((s, g) => s + g.ldaAmount, 0);
    const memberVotes = [];
    for (const p of pilots) {
      const m = members[p.pid];
      const mv = m.votes.find((v) => v.billKey === billKey);
      const rawVote = (memberVotesByBill.get(billKey) || {})[p.pid];
      if (!rawVote) continue;
      memberVotes.push({
        pid: p.pid,
        name: p.name,
        chamber: p.chamber,
        state: p.state,
        vote: rawVote,
        hasDonorLink: !!mv,
        voteScored: mv ? mv.voteScored : false,
        voteMatched: mv ? mv.voteMatched : null,
        donorsSplit: mv ? mv.donorsSplit : false,
        donorGroupNames: mv ? mv.donorGroups.map((d) => d.name) : [],
      });
    }
    bills[billKey] = {
      billKey,
      congress: bm.congress,
      number: bm.number,
      title: bm.title,
      date: bm.date,
      issues: [...bm.issues].sort(),
      totalReportedLdaSpend,
      groups,
      memberVotes,
    };
  }

  // Build topics index (unified for /i/<topic> pages and Compass)
  const topics = {};
  for (const bill of Object.values(bills)) {
    for (const ik of bill.issues) {
      if (!topics[ik]) {
        topics[ik] = {
          issueKey: ik,
          billKeys: [],
          groupMap: new Map(),
          totalReportedLdaSpend: 0,
        };
      }
      const t = topics[ik];
      t.billKeys.push(bill.billKey);
      for (const g of bill.groups) {
        const cur = t.groupMap.get(g.orgKey) || {
          orgKey: g.orgKey,
          name: g.name,
          industry: g.industry,
          cmteId: g.cmteId,
          fecUrl: g.fecUrl,
          ldaReports: 0,
          totalReportedSpend: 0,
          seenFilingUrls: new Set(),
          bills: [],
        };
        for (const fl of g.ldaFilings || []) {
          if (!cur.seenFilingUrls.has(fl.url)) {
            cur.seenFilingUrls.add(fl.url);
            cur.ldaReports += 1;
            cur.totalReportedSpend += Number(fl.amount) || 0;
          }
        }
        cur.bills.push({
          billKey: bill.billKey,
          number: bill.number,
          title: bill.title,
          position: g.position,
          positionLabel: g.positionLabel,
          positionUrl: g.positionUrl,
        });
        t.groupMap.set(g.orgKey, cur);
      }
    }
  }

  const topicsOut = {};
  for (const [ik, t] of Object.entries(topics)) {
    const groups = [...t.groupMap.values()]
      .map((g) => ({
        orgKey: g.orgKey,
        name: g.name,
        industry: g.industry,
        cmteId: g.cmteId,
        fecUrl: g.fecUrl,
        ldaReports: g.ldaReports,
        totalReportedSpend: g.totalReportedSpend,
        bills: g.bills,
      }))
      .sort((a, b) => b.totalReportedSpend - a.totalReportedSpend);
    const totalReportedLdaSpend = groups.reduce((s, g) => s + g.totalReportedSpend, 0);
    const sortedBillKeys = [...new Set(t.billKeys)].sort((a, b) => (bills[b]?.date || "").localeCompare(bills[a]?.date || ""));
    topicsOut[ik] = {
      issueKey: ik,
      billCount: sortedBillKeys.length,
      groupCount: groups.length,
      totalReportedLdaSpend,
      groups: groups.map((g) => ({
        orgKey: g.orgKey,
        name: g.name,
        industry: g.industry,
        cmteId: g.cmteId,
        fecUrl: g.fecUrl,
        ldaReports: g.ldaReports,
        totalReportedSpend: g.totalReportedSpend,
        billKeys: [...new Set(g.bills.map((b) => b.billKey))],
      })),
      billKeys: sortedBillKeys,
    };
  }

  return {
    _generatedBy: "scripts/gen-money-vs-votes.mjs — do not edit by hand.",
    asOf,
    minScoredVotes: MIN_SCORED_VOTES,
    disclaimer: DISCLAIMER,
    ldaSpendCaveat: "Reported LDA quarterly amounts cover all lobbying on a filing and are not specific to a single bill.",
    sources: [
      { label: "FEC Bulk PAC Contributions (itpas2, 2024 & 2026 cycles)", url: "https://www.fec.gov/data/browse-data/?tab=bulk-data" },
      { label: "U.S. Senate Lobbying Disclosure Act Database (LD-2)", url: "https://lda.gov/filings/public/filing/search/" },
      { label: "Congress.gov / House & Senate Roll-Call Votes", url: "https://www.congress.gov/" },
    ],
    stats: {
      memberCount: Object.keys(members).length,
      membersWithBadge: Object.values(members).filter((m) => m.hasEnoughData).length,
      billCount: Object.keys(bills).length,
      topicCount: Object.keys(topicsOut).length,
      orgCount: Object.keys(orgs).length,
    },
    members,
    topics: topicsOut,
    bills,
  };
}

async function main() {
  const args = process.argv.slice(2);
  const R = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
  if (args.includes("--check")) {
    const doc = JSON.parse(R(OUT_PATH));
    console.log("money-vs-votes.json:", JSON.stringify(doc.stats));
    return;
  }
  const cacheIdx = args.indexOf("--from-cache");
  if (cacheIdx < 0 || !args[cacheIdx + 1]) {
    throw new Error("Pass --from-cache <dir> containing pilot-pacs.json, votes-full.json, and lda-donors-raw.json");
  }
  const cacheDir = args[cacheIdx + 1];
  const fecIds = JSON.parse(R(FEC_IDS_PATH)).people;
  const positionsSeed = JSON.parse(R(POSITIONS_PATH));
  const pacsByPid = JSON.parse(fs.readFileSync(path.join(cacheDir, "pilot-pacs.json"), "utf8"));
  const votesByPid = JSON.parse(fs.readFileSync(path.join(cacheDir, "votes-full.json"), "utf8"));
  const donorsLda = JSON.parse(fs.readFileSync(path.join(cacheDir, "lda-donors-raw.json"), "utf8"));

  const doc = buildDataset({
    pilots: DEFAULT_PILOTS,
    fecIds,
    positionsSeed,
    pacsByPid,
    votesByPid,
    donorsLda,
    asOf: new Date().toISOString().slice(0, 10),
  });

  fs.writeFileSync(path.join(ROOT, OUT_PATH), JSON.stringify(doc, null, 1) + "\n");
  console.log("Wrote " + OUT_PATH + " (" + (Buffer.byteLength(JSON.stringify(doc)) / 1024).toFixed(1) + " KB)");
  console.log("Stats:", doc.stats);
  for (const m of Object.values(doc.members)) {
    console.log(
      "  " + m.pid.padEnd(15) +
      " scored=" + String(m.scoredVotes).padStart(2) +
      " matched=" + String(m.matchedVotes).padStart(2) +
      " opp=" + String(m.oppositeVotes).padStart(2) +
      " unscored=" + String(m.unscoredVotes).padStart(2) +
      " (split=" + m.splitVotes + ")" +
      " pct=" + (m.matchPct == null ? "Not enough data" : m.matchPct + "%") +
      " topics=" + m.topicsWithLobbying.length
    );
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
