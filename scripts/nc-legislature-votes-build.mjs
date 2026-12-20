#!/usr/bin/env node
// Reproducible builder for State 28: North Carolina General Assembly voting record
// Reads db/vr-north-carolina-bills.json and cmp-data.js, fetches official ncleg.gov
// BillLookup and RollCallVoteTranscript pages, verifies every tally from member votes,
// matches active profiled NC legislators deterministically, and writes:
//   db/nc-legislature-votes.json
//   db/nc-legislature-audit.json
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const LOPSIDED_BELOW = 0.1;

function decodeHtml(s) {
  return String(s || "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&apos;/gi, "'")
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
    .replace(/[^a-z\s.-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function lastNameOf(full) {
  const parts = normName(full).split(" ").filter(Boolean);
  return parts[parts.length - 1] || "";
}

function toIsoDate(mdyTime) {
  const m = String(mdyTime || "").match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!m) return "";
  return m[3] + "-" + m[1].padStart(2, "0") + "-" + m[2].padStart(2, "0");
}

async function fetchText(url, retries = 3) {
  for (let i = 1; i <= retries; i++) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 15000);
      const res = await fetch(url, {
        signal: ctrl.signal,
        headers: { "User-Agent": "PolitiDex-StateVotes/1.0" },
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error("HTTP " + res.status + " for " + url);
      return await res.text();
    } catch (err) {
      if (i === retries) throw err;
      await new Promise((r) => setTimeout(r, 700 * i));
    }
  }
}

function parseBillPageRolls(html) {
  const seen = new Set();
  const rolls = [];
  const rcRe = /href="(\/Legislation\/Votes\/RollCallVoteTranscript\/2025\/([HS])\/(\d+))"[^>]*>\s*(PASS|FAIL)\s*:\s*(\d+)\s*-\s*(\d+)\s*<\/a>/gi;
  for (const m of html.matchAll(rcRe)) {
    const key = m[2] + "/" + m[3];
    if (seen.has(key)) continue;
    seen.add(key);
    rolls.push({
      chamber: m[2],
      num: Number(m[3]),
      url: "https://www.ncleg.gov" + m[1],
      pass: m[4].toUpperCase() === "PASS",
      yes: Number(m[5]),
      no: Number(m[6]),
    });
  }
  const sPass = rolls.filter((r) => r.chamber === "S" && r.pass).sort((a, b) => b.num - a.num);
  const hPass = rolls.filter((r) => r.chamber === "H" && r.pass).sort((a, b) => b.num - a.num);
  return { senateFinal: sPass[0] || null, houseFinal: hPass[0] || null };
}

function parseRollCallTranscript(html) {
  const numM = html.match(/Roll Call<\/span>\s*#(\d+)/i);
  const outcomeM = html.match(/Outcome:<\/span>\s*([^<]+)/i);
  const timeM = html.match(/Time:<\/span>\s*([^<]+)/i);
  const voteM = html.match(/Vote:<\/span>(?:&nbsp;|\s)*([^<]+)/i);
  const getInt = (label) => {
    const m = html.match(new RegExp(label + ":\\s*<\\/span>\\s*(\\d+)", "i"))
      || html.match(new RegExp(label + ":<\\/span>\\s*(\\d+)", "i"));
    return m ? Number(m[1]) : 0;
  };
  const ayes = getInt("Ayes");
  const noes = getInt("Noes");
  const notVoting = getInt("Not Voting");
  const excAbs = getInt("Excused Absence");
  const excVote = getInt("Excused Vote");

  const bucketRe = /<span class="fw-bold">([^<]+)<\/span><\/div>\s*<div class="col-12">([\s\S]*?)<\/div>/gi;
  const members = [];
  for (const m of html.matchAll(bucketRe)) {
    const heading = decodeHtml(m[1]);
    const partyM = heading.match(/\((Democrat|Republican|Independent|Unaffiliated)\)/i);
    if (!partyM) continue;
    const party = partyM[1][0].toUpperCase();
    let vote = "A";
    if (/^Ayes/i.test(heading)) vote = "Y";
    else if (/^Noes/i.test(heading)) vote = "N";
    // Decode HTML entities BEFORE splitting on ';' so entities like Par&#xE9; stay intact!
    const listText = decodeHtml(m[2].replace(/<[^>]+>/g, " "));
    if (!listText || /^None$/i.test(listText)) continue;
    for (const rawName of listText.split(";").map((s) => s.trim()).filter(Boolean)) {
      members.push({ rawName, party, vote });
    }
  }
  return {
    num: numM ? Number(numM[1]) : 0,
    outcome: outcomeM ? decodeHtml(outcomeM[1]) : "",
    date: toIsoDate(timeM ? decodeHtml(timeM[1]) : ""),
    motion: voteM ? decodeHtml(voteM[1]) : "FLOOR PASSAGE",
    ayes,
    noes,
    other: notVoting + excAbs + excVote,
    members,
  };
}

// Explicit known former / departed / unprofiled NC legislators who cast votes in 2025-2026
// (verified against ncleg.gov: seats either vacated/unprofiled in cmp-data.js or replaced mid-biennium).
const KNOWN_NON_ROSTER = {
  S: new Set(["Hanig|R", "Everitt|D", "Meyer|D"]),
  H: new Set(["Balkcom|R", "Johnson|R", "Stevens|R", "Clampitt|R", "Brockman|D"]),
};

function buildMatcher(roster) {
  return function matchVoter(rawName, party) {
    const clean = normName(rawName);
    // 1. Exact last name (+ party if roster has party)
    let hits = roster.filter((p) => lastNameOf(p.name) === clean && (!p.party || p.party === party));
    if (hits.length === 1) return hits[0].id;

    // 2. Multi-word last name like "von Haefen"
    if (clean.includes(" ") && !clean.includes(".")) {
      hits = roster.filter((p) => normName(p.name).endsWith(" " + clean) && (!p.party || p.party === party));
      if (hits.length === 1) return hits[0].id;
    }

    // 3. Initial + last name like "D. Hall", "T. Brown", "F. Jackson", "K. Hall"
    if (clean.includes(".") || clean.includes(" ")) {
      const parts = clean.split(/[\s.]+/).filter(Boolean);
      const init = parts[0];
      const ln = parts[parts.length - 1];
      hits = roster.filter((p) => {
        const pParts = normName(p.name).split(" ").filter(Boolean);
        return pParts[pParts.length - 1] === ln && pParts[0].startsWith(init) && (!p.party || p.party === party);
      });
      if (hits.length === 1) return hits[0].id;
      hits = roster.filter((p) => {
        const pParts = normName(p.name).split(" ").filter(Boolean);
        return pParts[pParts.length - 1] === ln && pParts[0].startsWith(init);
      });
      if (hits.length === 1) return hits[0].id;
    }

    // 4. Fallback exact last name ignoring party if unique
    hits = roster.filter((p) => lastNameOf(p.name) === clean);
    if (hits.length === 1) return hits[0].id;

    return null;
  };
}

// Load curated bills and NC active roster
const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-north-carolina-bills.json"), "utf8"));
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), ctx);
const ncEntries = Object.entries(ctx.window.CMP_DATA).filter(([, p]) => p && p.state === "North Carolina");

const senateRoster = ncEntries
  .filter(([, p]) => p.office === "North Carolina State Senator" || p.office === "State Senate President pro Tempore")
  .map(([id, p]) => ({ id, name: p.name, party: p.party || null, district: p.district || "" }));
const houseRoster = ncEntries
  .filter(([, p]) => p.office === "North Carolina State Representative" || p.office === "State House Speaker")
  .map(([id, p]) => ({ id, name: p.name, party: p.party || null, district: p.district || "" }));

const matchSenate = buildMatcher(senateRoster);
const matchHouse = buildMatcher(houseRoster);

const isNonLopsided = (r) => r && r.yes + r.no > 0 && Math.min(r.yes, r.no) / (r.yes + r.no) >= LOPSIDED_BELOW;

console.log("Building NC voting record for " + billsFile.bills.length + " curated laws (Senate roster: " + senateRoster.length + ", House roster: " + houseRoster.length + ")...");

const billMeta = {};
const rollTasks = [];
for (let i = 0; i < billsFile.bills.length; i += 8) {
  const batch = billsFile.bills.slice(i, i + 8);
  const res = await Promise.all(
    batch.map(async (b) => {
      const html = await fetchText(b.sourceUrl);
      const { senateFinal, houseFinal } = parseBillPageRolls(html);
      return { bill: b, senateFinal, houseFinal };
    })
  );
  for (const { bill: b, senateFinal, houseFinal } of res) {
    const mk = (b.session ? b.session + "|" : "") + b.bill;
    billMeta[mk] = {
      title: b.title,
      session: b.session || "2025-2026",
      billNum: b.bill,
      outcome: b.outcome,
      sourceUrl: b.sourceUrl,
    };
    if (isNonLopsided(senateFinal)) rollTasks.push({ bill: b, chamber: "S", ref: senateFinal });
    if (isNonLopsided(houseFinal)) rollTasks.push({ bill: b, chamber: "H", ref: houseFinal });
  }
}

console.log("Fetching " + rollTasks.length + " official NCGA RollCallVoteTranscript pages...");

const rolls = [];
const rollVerification = [];
const unrecognizedNames = [];
const nonRosterVoters = { senate: new Set(), house: new Set() };
const matchedActiveIds = { senate: new Set(), house: new Set() };
let totalChamberVoteRows = 0;
let matchedActiveVoteRows = 0;

for (let i = 0; i < rollTasks.length; i += 8) {
  const batch = rollTasks.slice(i, i + 8);
  const res = await Promise.all(
    batch.map(async (t) => {
      const html = await fetchText(t.ref.url);
      const parsed = parseRollCallTranscript(html);
      return { ...t, parsed };
    })
  );
  for (const item of res) {
    const { bill: b, chamber, ref, parsed } = item;
    const matcher = chamber === "S" ? matchSenate : matchHouse;
    const knownNon = KNOWN_NON_ROSTER[chamber];

    let recomputedY = 0;
    let recomputedN = 0;
    let recomputedA = 0;
    const votesMap = {};

    for (const m of parsed.members) {
      if (m.vote === "Y") recomputedY++;
      else if (m.vote === "N") recomputedN++;
      else recomputedA++;
      totalChamberVoteRows++;

      const id = matcher(m.rawName, m.party);
      if (id) {
        if (votesMap[id]) {
          throw new Error("Duplicate matched voter " + id + " on " + b.bill + " " + chamber + " #" + ref.num);
        }
        votesMap[id] = m.vote;
        matchedActiveVoteRows++;
        (chamber === "S" ? matchedActiveIds.senate : matchedActiveIds.house).add(id);
      } else {
        const token = m.rawName + "|" + m.party;
        if (knownNon.has(token)) {
          (chamber === "S" ? nonRosterVoters.senate : nonRosterVoters.house).add(m.rawName);
        } else {
          unrecognizedNames.push({ bill: b.bill, chamber, rollNum: ref.num, rawName: m.rawName, party: m.party });
        }
      }
    }

    const tallyOk =
      recomputedY === parsed.ayes &&
      recomputedN === parsed.noes &&
      recomputedY === ref.yes &&
      recomputedN === ref.no;

    rollVerification.push({
      bill: b.bill,
      chamber,
      rollNum: ref.num,
      date: parsed.date,
      motion: parsed.motion,
      officialAyes: parsed.ayes,
      officialNoes: parsed.noes,
      officialOther: parsed.other,
      recomputedAyes: recomputedY,
      recomputedNoes: recomputedN,
      recomputedOther: recomputedA,
      matchedActiveCount: Object.keys(votesMap).length,
      tallyOk,
      sourceUrl: ref.url,
    });

    rolls.push({
      b: b.bill,
      s: b.session || "2025-2026",
      c: chamber,
      d: parsed.date,
      vk: "RC" + ref.num,
      m: parsed.motion,
      r: parsed.outcome || "PASS",
      t: [parsed.ayes, parsed.noes, parsed.other],
      u: ref.url,
      v: votesMap,
    });
  }
}

rolls.sort((a, b) => a.d.localeCompare(b.d) || a.b.localeCompare(b.b) || a.c.localeCompare(b.c));

const allTalliesVerified = rollVerification.length > 0 && rollVerification.every((x) => x.tallyOk);
const unmatchedSenate = senateRoster.filter((p) => !matchedActiveIds.senate.has(p.id)).map((p) => ({
  id: p.id,
  name: p.name,
  district: p.district,
  note: p.id === "tillett_nc" ? "Seated in late 2026 after July 2026 adjournment; did not vote on curated 2025-2026 statewide laws (replaced Bobby Hanig in SD 1)." : "No counting votes in curated set.",
}));
const unmatchedHouse = houseRoster.filter((p) => !matchedActiveIds.house.has(p.id)).map((p) => ({
  id: p.id,
  name: p.name,
  district: p.district,
}));

const votesOut = {
  state: "NC",
  stateName: "North Carolina",
  legislature: "North Carolina General Assembly",
  generatedAt: new Date().toISOString().slice(0, 10),
  source: billsFile.source,
  bills: billMeta,
  rolls,
};

const auditOut = {
  state: "NC",
  stateName: "North Carolina",
  generatedAt: new Date().toISOString().slice(0, 10),
  allTalliesVerified,
  verificationMethod:
    "Every roll call's official Ayes and Noes tally was recomputed directly from the official North Carolina General Assembly Roll Call Vote Transcript page (ncleg.gov/Legislation/Votes/RollCallVoteTranscript/2025) and cross-checked against the tally shown on the official NCGA BillLookup page (ncleg.gov/BillLookup/2025).",
  unrecognizedNames,
  counts: {
    curatedBills: billsFile.bills.length,
    countingRolls: rolls.length,
    senateRolls: rolls.filter((r) => r.c === "S").length,
    houseRolls: rolls.filter((r) => r.c === "H").length,
    totalChamberVoteRows,
    matchedActiveVoteRows,
    activeSenateRoster: senateRoster.length,
    matchedActiveSenators: matchedActiveIds.senate.size,
    activeHouseRoster: houseRoster.length,
    matchedActiveHouse: matchedActiveIds.house.size,
    nonRosterSenateVoters: nonRosterVoters.senate.size,
    nonRosterHouseVoters: nonRosterVoters.house.size,
  },
  unmatchedActiveRoster: {
    senate: unmatchedSenate,
    house: unmatchedHouse,
  },
  nonRosterVoters: {
    senate: [...nonRosterVoters.senate].sort(),
    house: [...nonRosterVoters.house].sort(),
  },
  rollVerification,
};

fs.writeFileSync(path.join(ROOT, "db/nc-legislature-votes.json"), JSON.stringify(votesOut, null, 2) + "\n");
fs.writeFileSync(path.join(ROOT, "db/nc-legislature-audit.json"), JSON.stringify(auditOut, null, 2) + "\n");

console.log("DONE!");
console.log("allTalliesVerified:", allTalliesVerified);
console.log("unrecognizedNames:", unrecognizedNames.length);
console.log("counts:", auditOut.counts);
console.log("unmatchedActiveRoster:", auditOut.unmatchedActiveRoster);
