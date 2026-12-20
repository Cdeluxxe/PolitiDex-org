#!/usr/bin/env node
// Reproducible builder for State 30: Pennsylvania General Assembly voting record
// Reads db/vr-pennsylvania-bills.json and cmp-data.js, fetches official palegis.us
// 2025-2026 Regular Session roll-call lists by bill and member-by-member Roll Call
// Vote Summaries, verifies every tally from member votes, matches active profiled
// PA legislators deterministically, and writes:
//   db/pa-legislature-votes.json
//   db/pa-legislature-audit.json
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const LOPSIDED_BELOW = 0.1;
const SESS_YR = "2025";

function decodeHtml(s) {
  return String(s || "")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function stripDiacritics(s) {
  return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function normName(s) {
  return stripDiacritics(s)
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/,\s*(jr|sr|iii|ii|iv|phd|ph\.d\.|md|m\.d\.|esq)\.?/g, " ")
    .replace(/\b(jr|sr|iii|ii|iv|phd)\.?$/g, " ")
    .replace(/["'.,]/g, " ")
    .replace(/[^a-z\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function firstLastTokens(full) {
  const parts = normName(full).split(" ").filter(Boolean);
  if (parts.length <= 1) return { first: parts[0] || "", last: parts[0] || "", all: parts };
  const noInit = parts.filter((p, idx) => idx === 0 || idx === parts.length - 1 || p.length > 1);
  return { first: noInit[0], last: noInit[noInit.length - 1], all: noInit };
}

function mdyToIso(mdy) {
  const m = String(mdy || "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return "";
  return m[3] + "-" + m[1].padStart(2, "0") + "-" + m[2].padStart(2, "0");
}

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
function longDateToIso(s) {
  const m = String(s || "").match(/([A-Za-z]+)\.?\s+(\d{1,2}),\s*(\d{4})/);
  if (!m) return "";
  const mo = MONTHS[m[1].slice(0, 4).toLowerCase()] || MONTHS[m[1].slice(0, 3).toLowerCase()];
  if (!mo) return "";
  return m[3] + "-" + String(mo).padStart(2, "0") + "-" + m[2].padStart(2, "0");
}

function enactedDateFromOutcome(outcome) {
  const m = String(outcome || "").match(/enacted\s+(\d{4}-\d{2}-\d{2})/i);
  return m ? m[1] : "9999-12-31";
}

async function fetchText(url, retries = 5) {
  for (let i = 1; i <= retries; i++) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 20000);
      const res = await fetch(url, {
        signal: ctrl.signal,
        headers: { "User-Agent": "PolitiDex-StateVotes/1.0" },
      });
      clearTimeout(timer);
      if (res.status === 429) {
        await new Promise((r) => setTimeout(r, 2000 * i));
        continue;
      }
      if (!res.ok) throw new Error("HTTP " + res.status + " for " + url);
      return await res.text();
    } catch (err) {
      if (i === retries) throw err;
      await new Promise((r) => setTimeout(r, 900 * i));
    }
  }
}

const byBillUrl = (chamber, bill) =>
  "https://www.palegis.us/" + (chamber === "S" ? "senate" : "house") +
  "/roll-calls/bybill?sessYr=" + SESS_YR + "&sessInd=0&billBody=" + bill[0] + "&billType=B&billNum=" + bill.slice(2);
const summaryUrl = (chamber, rcNum) =>
  "https://www.palegis.us/" + (chamber === "S" ? "senate" : "house") +
  "/roll-calls/summary?sessYr=" + SESS_YR + "&sessInd=0&rcNum=" + rcNum;

// Parse the by-bill roll-call table. The date is read strictly from the same
// <tr> as the roll-call link (the page lists newest first, so nearby text
// outside the row would give the wrong date).
function parseByBill(html, chamber) {
  const rows = [];
  for (const tr of html.matchAll(/<tr>([\s\S]*?)<\/tr>/gi)) {
    const row = tr[1];
    const dM = row.match(/<td>\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*<\/td>/i);
    const aM = row.match(new RegExp("<a[^>]*href=\"/" + (chamber === "S" ? "senate" : "house") + "/roll-calls/summary\\?[^\"]*rcNum=(\\d+)\"[^>]*>([\\s\\S]*?)</a>", "i"));
    if (!dM || !aM) continue;
    rows.push({
      date: mdyToIso(dM[1]),
      rcNum: Number(aM[1]),
      label: decodeHtml(aM[2].replace(/<[^>]+>/g, "")),
    });
  }
  return rows;
}

// Passing floor votes on the bill itself: final passage (including the vote
// after a reconsideration) and concurrence in the other chamber's amendments.
function isFloorPassLabel(label) {
  if (/amendment no|motion to table|recommit|suspend|previous question/i.test(label)) return false;
  return /final passage|concur/i.test(label);
}

function motionOf(label) {
  const l = label.replace(/^.*?\bPN\s*\d+,?\s*/i, "").replace(/^\d{4}\s*A\d+,?\s*/i, "").trim();
  if (/concur/i.test(l)) return "CONCURRENCE IN AMENDMENTS";
  if (/reconsider/i.test(l)) return "FINAL PASSAGE (RECONSIDERED)";
  return "FINAL PASSAGE";
}

function parseSummary(html) {
  const text = decodeHtml(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, "").replace(/<[^>]+>/g, " "));
  const dM = text.match(/Vote Date\s+(?:[A-Za-z]+\s+)?([A-Za-z]+\.?\s+\d{1,2},\s*\d{4})/i);
  const aM = text.match(/\bAction\s+(.+?)\s+Short Title/i);
  const bM = text.match(/\bBill\s+((?:House|Senate) Bill \d+)/i);
  const tally = {};
  for (const k of ["Yea", "Nay", "No Vote", "Leave"]) {
    const m = text.match(new RegExp("\\b" + k + "\\s+(\\d+)\\b"));
    tally[k] = m ? Number(m[1]) : 0;
  }
  const members = [];
  const blocks = html.split(/<div class="rc-member\s/i).slice(1);
  for (const b of blocks) {
    const nM = b.match(/<a href='\/(?:senate|house)\/members\/bio\/\d+\/[^']*'[^>]*>([\s\S]*?)<\/a>/i);
    const vM = b.match(/<span class="badge[^"]*"\s+title="([^"]+)"\s+data-bs-toggle="tooltip"/i);
    const pM = b.match(/badge bg-party-([A-Z])"/i);
    const distM = b.match(/District(?:&nbsp;|\s)+(\d+)/i);
    if (!nM || !vM) continue;
    const name = decodeHtml(nM[1].replace(/<[^>]+>/g, "")).replace(/^(Sen|Rep)\.\s*/i, "");
    members.push({ name, vote: vM[1].trim(), party: pM ? pM[1] : "", district: distM ? distM[1] : "" });
  }
  return {
    date: dM ? longDateToIso(dM[1]) : "",
    action: aM ? aM[1].trim() : "",
    bill: bM ? bM[1] : "",
    yeas: tally["Yea"],
    nays: tally["Nay"],
    noVote: tally["No Vote"],
    leave: tally["Leave"],
    members,
  };
}

function isLopsided(yeas, nays) {
  const tot = yeas + nays;
  if (tot <= 0) return true;
  return Math.min(yeas, nays) / tot < LOPSIDED_BELOW;
}

function loadActivePaRoster() {
  const src = fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8");
  const sb = { window: {} };
  vm.runInNewContext(src, sb);
  const senate = [];
  const house = [];
  for (const [id, v] of Object.entries(sb.window.CMP_DATA || {})) {
    if (v.state !== "Pennsylvania") continue;
    const office = String(v.office || "");
    // Active PA legislators; leadership titles differ for Kim Ward, Jay Costa,
    // and Joanna McClinton. Candidates and U.S. Rep. Glenn Thompson are excluded.
    if (!/^(Pennsylvania State (Senator|Representative)|State Senate President pro Tempore|State Senate Democratic Leader|State House Speaker)$/i.test(office)) continue;
    const entry = {
      id,
      name: String(v.name || ""),
      norm: normName(v.name || ""),
      tok: firstLastTokens(v.name || ""),
      party: String(v.party || ""),
      office,
    };
    if (/senator|senate/i.test(office)) senate.push(entry);
    else house.push(entry);
  }
  return { senate, house };
}

// Explicit deterministic aliases for nickname / middle-name differences (populated as needed)
const ALIAS_BY_CHAMBER = {
  S: {},
  H: {},
};

function matchVoter(chamber, rawName, roster) {
  const n = normName(rawName);
  const aliasId = ALIAS_BY_CHAMBER[chamber][n];
  if (aliasId) return { id: aliasId, ambig: false };

  const exact = roster.filter((r) => r.norm === n);
  if (exact.length === 1) return { id: exact[0].id, ambig: false };
  if (exact.length > 1) return { id: null, ambig: true, candidates: exact.map((x) => x.id) };

  const vt = firstLastTokens(rawName);
  const fl = roster.filter((r) => r.tok.first === vt.first && r.tok.last === vt.last);
  if (fl.length === 1) return { id: fl[0].id, ambig: false };
  if (fl.length > 1) return { id: null, ambig: true, candidates: fl.map((x) => x.id) };

  const near = roster.filter(
    (r) =>
      r.tok.last === vt.last &&
      (r.tok.first.startsWith(vt.first.slice(0, 3)) || vt.first.startsWith(r.tok.first.slice(0, 3)))
  );
  if (near.length === 1) return { id: near[0].id, ambig: false };
  if (near.length > 1) return { id: null, ambig: true, candidates: near.map((x) => x.id) };

  const byLast = roster.filter((r) => r.tok.last === vt.last && r.tok.first[0] === vt.first[0]);
  if (byLast.length === 1) return { id: byLast[0].id, ambig: false };
  if (byLast.length > 1) return { id: null, ambig: true, candidates: byLast.map((x) => x.id) };

  return { id: null, ambig: false };
}

async function main() {
  const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-pennsylvania-bills.json"), "utf8"));
  const roster = loadActivePaRoster();
  console.log("Active PA roster:", roster.senate.length, "Senate,", roster.house.length, "House");
  if (roster.senate.length !== 50 || roster.house.length !== 203) throw new Error("Unexpected PA roster size");

  const billsOut = {};
  const rollsOut = [];
  const rollVerification = [];
  const unrecognized = [];
  const ambiguous = [];
  const nonRoster = { S: new Map(), H: new Map() };
  const matchedActive = { S: new Set(), H: new Set() };
  let totalChamberVoteRows = 0;
  let matchedActiveVoteRows = 0;
  let lopsidedSkipped = 0;

  for (const b of billsFile.bills) {
    const enactedDate = enactedDateFromOutcome(b.outcome);
    billsOut[b.session + "|" + b.bill] = {
      title: b.title,
      session: b.session,
      billNum: b.bill,
      outcome: b.outcome,
      sourceUrl: b.sourceUrl,
    };

    for (const chamber of ["S", "H"]) {
      const listUrl = byBillUrl(chamber, b.bill);
      const rows = parseByBill(await fetchText(listUrl), chamber);
      const floor = rows.filter((r) => isFloorPassLabel(r.label) && r.date && r.date <= enactedDate);
      // Latest passing floor vote on or before enactment; roll-call numbers
      // increase over time within a chamber, breaking same-day ties (e.g. a
      // reconsideration vote taken after the original final passage).
      floor.sort((x, y) => y.date.localeCompare(x.date) || y.rcNum - x.rcNum);
      const pick = floor[0];
      if (!pick) {
        console.log("No passing floor roll call:", b.bill, chamber);
        continue;
      }
      const url = summaryUrl(chamber, pick.rcNum);
      const sum = parseSummary(await fetchText(url));
      const billNo = Number((sum.bill.match(/\d+/) || [])[0]);
      if (billNo !== Number(b.bill.slice(2)) || !new RegExp(b.bill[0] === "H" ? "^House" : "^Senate").test(sum.bill)) {
        throw new Error("Summary " + url + " is for " + sum.bill + ", expected " + b.bill);
      }
      if (sum.date !== pick.date) throw new Error("Date mismatch " + b.bill + " " + chamber + " list=" + pick.date + " summary=" + sum.date);
      if (!/pass|concur/i.test(sum.action)) throw new Error("Unexpected action on " + url + ": " + sum.action);
      if (sum.yeas <= sum.nays) throw new Error("Picked roll call did not pass: " + url);

      const yeaMembers = sum.members.filter((m) => /^yea$/i.test(m.vote));
      const nayMembers = sum.members.filter((m) => /^nay$/i.test(m.vote));
      const otherMembers = sum.members.filter((m) => !/^(yea|nay)$/i.test(m.vote));
      if (yeaMembers.length !== sum.yeas || nayMembers.length !== sum.nays) {
        throw new Error(
          "Tally mismatch on " + b.bill + " " + chamber + " rc " + pick.rcNum +
          ": hdr=" + sum.yeas + "-" + sum.nays + " parsed=" + yeaMembers.length + "-" + nayMembers.length
        );
      }
      if (otherMembers.length !== sum.noVote + sum.leave) {
        throw new Error("Other-vote mismatch on " + b.bill + " " + chamber + " rc " + pick.rcNum);
      }

      if (isLopsided(sum.yeas, sum.nays)) {
        lopsidedSkipped++;
        rollVerification.push({
          bill: b.bill, chamber, rcNum: pick.rcNum, date: sum.date, action: sum.action, label: pick.label,
          officialYeas: sum.yeas, officialNays: sum.nays,
          recomputedYeas: yeaMembers.length, recomputedNays: nayMembers.length,
          counted: false, skippedReason: "lopsided (< 10% minority)", verified: true, sourceUrl: url,
        });
        await new Promise((z) => setTimeout(z, 200));
        continue;
      }

      const chRoster = chamber === "S" ? roster.senate : roster.house;
      const vMap = {};
      let matchedThisRoll = 0;
      for (const [code, list] of [["Y", yeaMembers], ["N", nayMembers]]) {
        for (const m of list) {
          totalChamberVoteRows++;
          const res = matchVoter(chamber, m.name, chRoster);
          if (res.ambig) {
            ambiguous.push({ bill: b.bill, chamber, name: m.name, candidates: res.candidates });
          } else if (res.id) {
            if (vMap[res.id]) throw new Error("Duplicate voter id " + res.id + " on " + url);
            vMap[res.id] = code;
            matchedActive[chamber].add(res.id);
            matchedActiveVoteRows++;
            matchedThisRoll++;
          } else {
            const key = m.name + (m.district ? " (District " + m.district + ")" : "");
            nonRoster[chamber].set(key, (nonRoster[chamber].get(key) || 0) + 1);
          }
        }
      }

      const motion = motionOf(pick.label);
      rollsOut.push({
        b: b.bill,
        s: b.session,
        c: chamber,
        d: sum.date,
        vk: String(pick.rcNum),
        m: motion + " (" + sum.action + ")",
        r: "Passed " + sum.yeas + "-" + sum.nays,
        t: [sum.yeas, sum.nays, otherMembers.length],
        u: url,
        v: vMap,
      });

      rollVerification.push({
        bill: b.bill, chamber, rcNum: pick.rcNum, date: sum.date, action: sum.action, label: pick.label,
        officialYeas: sum.yeas, officialNays: sum.nays,
        recomputedYeas: yeaMembers.length, recomputedNays: nayMembers.length,
        matchedActiveCount: matchedThisRoll,
        counted: true, verified: true, sourceUrl: url,
      });
      await new Promise((z) => setTimeout(z, 200));
    }
    await new Promise((z) => setTimeout(z, 200));
  }

  const unmatchedActive = {
    senate: roster.senate.filter((r) => !matchedActive.S.has(r.id)).map((r) => ({ id: r.id, name: r.name })),
    house: roster.house.filter((r) => !matchedActive.H.has(r.id)).map((r) => ({ id: r.id, name: r.name })),
  };
  const nrList = (m) => [...m.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, votes]) => ({ name, votes }));

  const today = new Date().toISOString().slice(0, 10);
  const votesJson = {
    state: "PA",
    stateName: "Pennsylvania",
    legislature: "Pennsylvania General Assembly",
    generatedAt: today,
    source: billsFile.source,
    bills: billsOut,
    rolls: rollsOut,
  };

  const auditJson = {
    state: "PA",
    stateName: "Pennsylvania",
    generatedAt: today,
    allTalliesVerified: rollVerification.every((r) => r.verified && r.officialYeas === r.recomputedYeas && r.officialNays === r.recomputedNays),
    verificationMethod: "For each curated act, each chamber's latest passing floor roll call on or before enactment (final passage, the final-passage vote after reconsideration, or concurrence in the other chamber's amendments) was taken from the official palegis.us roll-call list by bill, and its official Yea and Nay tally was recomputed directly from the full member-by-member breakdown on the official palegis.us Roll Call Vote Summary and verified to match the official Vote Summary exactly.",
    unrecognizedNames: unrecognized,
    ambiguousNames: ambiguous,
    counts: {
      curatedBills: billsFile.bills.length,
      countingRolls: rollsOut.length,
      senateRolls: rollsOut.filter((r) => r.c === "S").length,
      houseRolls: rollsOut.filter((r) => r.c === "H").length,
      lopsidedRollsSkipped: lopsidedSkipped,
      totalChamberVoteRows,
      matchedActiveVoteRows,
      activeSenateRoster: roster.senate.length,
      matchedActiveSenators: matchedActive.S.size,
      activeHouseRoster: roster.house.length,
      matchedActiveHouse: matchedActive.H.size,
      nonRosterSenateVoters: nonRoster.S.size,
      nonRosterHouseVoters: nonRoster.H.size,
    },
    unmatchedActiveRoster: unmatchedActive,
    nonRosterVoters: {
      senate: nrList(nonRoster.S),
      house: nrList(nonRoster.H),
    },
    rollVerification,
  };

  fs.writeFileSync(path.join(ROOT, "db/pa-legislature-votes.json"), JSON.stringify(votesJson, null, 2) + "\n");
  fs.writeFileSync(path.join(ROOT, "db/pa-legislature-audit.json"), JSON.stringify(auditJson, null, 2) + "\n");

  console.log("\n=== BUILD SUMMARY ===");
  console.log(JSON.stringify(auditJson.counts, null, 2));
  console.log("allTalliesVerified:", auditJson.allTalliesVerified);
  console.log("Ambiguous:", JSON.stringify(ambiguous));
  console.log("Unmatched active roster:", JSON.stringify(unmatchedActive));
  console.log("Non-roster voters:", JSON.stringify(auditJson.nonRosterVoters));
  for (const r of rollVerification) console.log(r.bill, r.chamber, r.rcNum, r.date, r.officialYeas + "-" + r.officialNays, r.counted ? "counted" : "LOPSIDED", "|", r.label);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
