#!/usr/bin/env node
// Build db/vt-legislature-votes.json and db/vt-legislature-audit.json from official
// Vermont General Assembly 2025-2026 Biennium roll-call HTML + JSON records
// saved under /workspace/vt-state/src/ (override with VT_SRC_DIR).
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SRC = process.env.VT_SRC_DIR || "/workspace/vt-state/src";

const SESSION_LABEL = "2025-2026 Biennium (2025 and 2026 Regular Sessions)";
const SOURCE =
  "Vermont General Assembly official bill status pages, enacted Acts archive, and official Senate and House roll-call vote records (legislature.vermont.gov) for the 2025-2026 Biennium";

// Selected official roll calls for the 20 curated bills:
// [session, bill, chamber, voteHeaderId, expectedDateISO, [yes, no, absent], kind]
// kind: "enacted" | "const_amend" | "vetoed" | "veto_override"
const SELECTED = [
  // === 2025 (10 bills, 15 roll calls: 12 counting + 3 verified lopsided skipped) ===
  ["2025", "H.454", "S", 80, "2025-06-16", [17, 12, 1], "enacted"],
  ["2025", "H.454", "H", 47, "2025-04-11", [87, 55, 7], "enacted"],
  ["2025", "H.493", "S", 60, "2025-05-01", [20, 10, 0], "enacted"],
  ["2025", "H.493", "H", 67, "2025-05-15", [132, 3, 14], "enacted"], // lopsided (2.2%) -> logged & skipped
  ["2025", "S.28",  "H", 49, "2025-04-17", [97, 43, 9], "enacted"],
  ["2025", "S.126", "H", 68, "2025-05-21", [99, 38, 12], "enacted"],
  ["2025", "H.218", "H", 34, "2025-03-28", [119, 24, 6], "enacted"],
  ["2025", "S.45",  "S", 18, "2025-03-18", [25, 5, 0], "enacted"],
  ["2025", "S.69",  "S", 13, "2025-03-12", [25, 5, 0], "enacted"],
  ["2025", "S.69",  "H", 70, "2025-05-23", [133, 9, 7], "enacted"], // lopsided (6.3%) -> logged & skipped
  ["2025", "PR.3",  "H", 55, "2025-05-01", [125, 15, 9], "const_amend"],
  ["2025", "PR.3",  "S", 21, "2025-03-20", [29, 0, 1], "const_amend"], // lopsided (0.0%) -> logged & skipped
  ["2025", "H.489", "H", 23, "2025-03-21", [91, 55, 3], "vetoed"],
  ["2025", "H.489", "S", 38, "2025-04-03", [17, 13, 0], "vetoed"],
  ["2025", "H.91",  "H", 75, "2025-05-29", [92, 42, 15], "vetoed"],

  // === 2026 (10 bills, 16 roll calls: 14 counting + 2 verified lopsided skipped) ===
  ["2026", "H.849", "H", 103, "2026-03-12", [97, 39, 13], "enacted"],
  ["2026", "H.849", "S", 128, "2026-04-14", [23, 7, 0], "enacted"],
  ["2026", "H.951", "H", 121, "2026-03-27", [97, 40, 11], "enacted"],
  ["2026", "H.951", "S", 133, "2026-04-28", [23, 7, 0], "enacted"],
  ["2026", "H.949", "H", 190, "2026-05-29", [111, 23, 15], "enacted"],
  ["2026", "H.949", "S", 134, "2026-04-29", [28, 2, 0], "enacted"], // lopsided (6.7%) -> logged & skipped
  ["2026", "S.209", "H", 146, "2026-05-07", [109, 30, 10], "enacted"],
  ["2026", "S.209", "S", 96,  "2026-02-12", [27, 2, 1], "enacted"], // lopsided (6.9%) -> logged & skipped
  ["2026", "H.527", "H", 177, "2026-05-26", [122, 14, 13], "enacted"],
  ["2026", "S.190", "H", 174, "2026-05-22", [87, 44, 18], "vetoed"],
  ["2026", "S.190", "S", 185, "2026-05-28", [17, 13, 0], "vetoed"],
  ["2026", "H.727", "S", 155, "2026-05-15", [26, 3, 1], "vetoed"],
  ["2026", "H.727", "H", 188, "2026-05-29", [83, 52, 15], "veto_override"],
  ["2026", "S.218", "H", 129, "2026-04-15", [85, 54, 9], "vetoed"],
  ["2026", "H.710", "H", 98,  "2026-02-18", [108, 30, 10], "vetoed"],
  ["2026", "S.230", "H", 167, "2026-05-21", [85, 48, 16], "vetoed"],
];

function isLopsided(yes, no) {
  const tot = yes + no;
  if (tot <= 0) return true;
  return Math.min(yes, no) * 10 < tot;
}

function billUrl(bill) {
  return "https://legislature.vermont.gov/bill/status/2026/" + bill;
}

function rollCallUrl(vhId) {
  return "https://legislature.vermont.gov/bill/roll-call/2026/" + vhId;
}

function normAlpha(s) {
  return (s || "").toLowerCase().replace(/[^a-z]/g, "");
}

function stripSuffix(name) {
  return (name || "").replace(/\s+(?:II|III|IV|Jr\.?|Sr\.?)$/i, "").trim();
}

function parseDateISO(mdy) {
  const m = (mdy || "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!m) throw new Error("Unparseable date: " + mdy);
  return m[3] + "-" + m[1].padStart(2, "0") + "-" + m[2].padStart(2, "0");
}

function decodeHtml(s) {
  return (s || "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&rsquo;/g, "'")
    .replace(/&lsquo;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function loadActiveVtRoster() {
  const sb = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), sb);
  const senate = [];
  const house = [];
  for (const [id, v] of Object.entries(sb.window.CMP_DATA || {})) {
    if (!v || v.state !== "Vermont" || v.former || v.status === "former") continue;
    const office = v.office || "";
    if (/^(Vermont State Senator|State Senate President)$/i.test(office)) {
      senate.push({ id, name: v.name, office, district: v.district || "" });
    } else if (/^(Vermont State Representative|State House Speaker)$/i.test(office)) {
      house.push({ id, name: v.name, office, district: v.district || "" });
    }
  }
  senate.sort((a, b) => a.id.localeCompare(b.id));
  house.sort((a, b) => a.id.localeCompare(b.id));
  return { senate, house };
}

function matchRosterToPeople(roster, people) {
  const byChamber = { S: people.filter((p) => p.PersonTypeID === "S"), H: people.filter((p) => p.PersonTypeID === "H") };
  const personIdToProfile = { S: new Map(), H: new Map() };
  const profileToPerson = new Map();
  const unmatched = { S: [], H: [] };

  for (const ch of ["S", "H"]) {
    const list = ch === "S" ? roster.senate : roster.house;
    const pool = byChamber[ch];
    for (const prof of list) {
      const cleanName = stripSuffix(prof.name);
      const parts = cleanName.split(/\s+/);
      const first = normAlpha(parts[0]);
      const last = normAlpha(parts[parts.length - 1]);
      const fullNorm = normAlpha(cleanName);
      const distNorm = normAlpha(prof.district);

      // 1. Exact full name match (FirstName + LastName or Nickname + LastName)
      let hits = pool.filter((p) => {
        const pFirst = (p.FirstName || "").replace(/"[^"]*"/g, "").trim();
        const pNick = ((p.FirstName || "").match(/"([^"]+)"/) || [])[1] || "";
        const pFull = normAlpha(pFirst + " " + (p.LastName || ""));
        const pNickFull = pNick ? normAlpha(pNick + " " + (p.LastName || "")) : "";
        return pFull === fullNorm || (pNickFull && pNickFull === fullNorm);
      });

      // 2. Fallback: last name token match + first name or nickname or district
      if (hits.length !== 1) {
        hits = pool.filter((p) => {
          const pLastNorm = normAlpha(p.LastName || "");
          const pFirstRaw = (p.FirstName || "").toLowerCase();
          const pFirstNorm = normAlpha((p.FirstName || "").replace(/"[^"]*"/g, ""));
          const pNickNorm = normAlpha(((p.FirstName || "").match(/"([^"]+)"/) || [])[1] || "");
          const lastOk = pLastNorm === last || pLastNorm.endsWith(last) || normAlpha(parts.slice(1).join(" ")) === pLastNorm;
          if (!lastOk) return false;
          const firstOk = pFirstNorm === first || pNickNorm === first || pFirstNorm.startsWith(first.slice(0, 3)) || pFirstRaw.includes('"' + first + '"');
          if (firstOk) return true;
          const pDistNorm = normAlpha((p.District || "").replace(/District$/i, ""));
          return distNorm && pDistNorm === distNorm;
        });
      }

      // 3. Disambiguate by district if >1 hit
      if (hits.length > 1 && distNorm) {
        const dHits = hits.filter((p) => normAlpha((p.District || "").replace(/District$/i, "")) === distNorm);
        if (dHits.length === 1) hits = dHits;
      }

      // 4. Prefer active (non-terminated) if still >1
      if (hits.length > 1) {
        const actHits = hits.filter((p) => !(p.TerminationReason || "").trim());
        if (actHits.length === 1) hits = actHits;
      }

      if (hits.length === 1) {
        const person = hits[0];
        if (personIdToProfile[ch].has(person.PersonID)) {
          throw new Error("Duplicate PersonID match: " + person.PersonID + " for " + prof.id);
        }
        personIdToProfile[ch].set(person.PersonID, prof);
        profileToPerson.set(prof.id, person);
      } else {
        unmatched[ch].push({ id: prof.id, name: prof.name, district: prof.district, hits: hits.map((h) => h.PersonID + ":" + h.FirstName + " " + h.LastName) });
      }
    }
  }
  return { personIdToProfile, profileToPerson, unmatched };
}

function parseRollCallHtml(vhId) {
  const html = fs.readFileSync(path.join(SRC, "rollcalls", "rc-" + vhId + ".html"), "utf8");
  const idx = html.indexOf("<h1>Roll Call Vote Record</h1>");
  if (idx < 0) throw new Error("Missing Roll Call Vote Record heading in rc-" + vhId + ".html");
  const sec = html.slice(idx, idx + 3000);
  const dtDd = [...sec.matchAll(/<dt>([^<]+)<\/dt>\s*<dd>([\s\S]*?)<\/dd>/gi)];
  const meta = {};
  for (const m of dtDd) meta[m[1].trim()] = decodeHtml(m[2]);
  const journalHref = (sec.match(/<dt>Journal Page<\/dt>\s*<dd><a href="([^"]+)"/i) || [])[1] || null;
  const h4 = (sec.match(/<h4>([\s\S]*?)<\/h4>/i) || [])[1] || "";
  const billMatch = h4.match(/>([A-Z]+\.\d+)</);
  return {
    bill: billMatch ? billMatch[1] : null,
    dateRaw: meta["Date"] || "",
    dateISO: parseDateISO(meta["Date"] || ""),
    question: meta["Question"] || "",
    pubYes: Number(meta["Total Yes"]),
    pubNo: Number(meta["Total No"]),
    pubAbsent: Number(meta["Total Absent"]),
    passFail: meta["Pass/Fail"] || "",
    journalLabel: meta["Journal Page"] || "",
    journalUrl: journalHref ? "https://legislature.vermont.gov/" + journalHref : null,
  };
}

function main() {
  const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-vermont-bills.json"), "utf8"));
  const people = JSON.parse(fs.readFileSync(path.join(SRC, "people-2026.json"), "utf8")).data || [];
  const peopleById = new Map(people.map((p) => [String(p.PersonID), p]));

  const roster = loadActiveVtRoster();
  if (roster.senate.length !== 30 || roster.house.length !== 150) {
    throw new Error("Unexpected VT roster size: " + roster.senate.length + " S / " + roster.house.length + " H");
  }

  const { personIdToProfile, profileToPerson, unmatched } = matchRosterToPeople(roster, people);
  if (unmatched.S.length || unmatched.H.length) {
    throw new Error("Unmatched VT active roster members: " + JSON.stringify(unmatched, null, 2));
  }

  const billsMeta = {};
  const billByRef = new Map();
  for (const b of billsFile.bills) {
    const ref = b.session + "|" + b.bill;
    if (b.sourceUrl !== billUrl(b.bill)) throw new Error("Bad sourceUrl for " + ref + ": " + b.sourceUrl);
    if (String(b.year) !== b.session) throw new Error("Year/session mismatch for " + ref);
    billsMeta[ref] = {
      title: b.title,
      officialTitle: b.officialTitle,
      session: b.session,
      billNum: b.bill,
      outcome: b.outcome,
      sourceUrl: b.sourceUrl,
    };
    billByRef.set(ref, b);
  }

  const rollsOut = [];
  const rollVerification = [];
  const memberNames = {};
  const unrecognizedNames = [];
  const ambiguousNames = [];
  const matched = { S: new Set(), H: new Set() };
  const nonRoster = { S: new Map(), H: new Map() };
  let totalChamberVoteRows = 0;
  let matchedActiveVoteRows = 0;
  let lopsidedRollsSkipped = 0;

  const seenSel = new Set();
  for (const [session, bill, ch, vhId, expectedDate, expectedTally, kind] of SELECTED) {
    const ref = session + "|" + bill;
    const b = billByRef.get(ref);
    if (!b) throw new Error("Selected bill not curated: " + ref);
    if (seenSel.has(ref + "|" + ch)) throw new Error("Duplicate chamber selection for " + ref + "|" + ch);
    seenSel.add(ref + "|" + ch);

    const htmlMeta = parseRollCallHtml(vhId);
    if (htmlMeta.bill !== bill) throw new Error("Bill mismatch in rc-" + vhId + ": " + htmlMeta.bill + " vs " + bill);
    if (htmlMeta.dateISO !== expectedDate) throw new Error("Date mismatch in rc-" + vhId + ": " + htmlMeta.dateISO + " vs " + expectedDate);
    if (htmlMeta.pubYes !== expectedTally[0] || htmlMeta.pubNo !== expectedTally[1] || htmlMeta.pubAbsent !== expectedTally[2]) {
      throw new Error("Published tally mismatch in rc-" + vhId + ": " + JSON.stringify([htmlMeta.pubYes, htmlMeta.pubNo, htmlMeta.pubAbsent]) + " vs " + JSON.stringify(expectedTally));
    }

    const rcJson = JSON.parse(fs.readFileSync(path.join(SRC, "rollcalls", "rc-" + vhId + ".json"), "utf8")).data || [];
    let yes = 0, no = 0, absent = 0, notVoting = 0;
    for (const row of rcJson) {
      const vw = (row.MemberVote || "").trim();
      if (/^Yea$/i.test(vw)) yes++;
      else if (/^Nay$/i.test(vw)) no++;
      else if (/^Absent$/i.test(vw)) absent++;
      else if (/^Not Voting$/i.test(vw)) notVoting++;
      else throw new Error("Unknown MemberVote in rc-" + vhId + ": " + vw);
    }

    const verified = yes === htmlMeta.pubYes && no === htmlMeta.pubNo && absent === htmlMeta.pubAbsent;
    if (!verified) {
      throw new Error("Recomputed tally mismatch in rc-" + vhId + ": calc=" + [yes, no, absent] + " pub=" + [htmlMeta.pubYes, htmlMeta.pubNo, htmlMeta.pubAbsent]);
    }

    const lopsided = isLopsided(yes, no);
    const chamberName = ch === "S" ? "Senate" : "House";
    const motion = chamberName + " roll call #" + vhId + " (" + htmlMeta.question + ")";
    const resultLabel =
      kind === "veto_override"
        ? htmlMeta.passFail === "Pass"
          ? "Veto override prevailed"
          : "Veto sustained (override failed)"
        : htmlMeta.passFail === "Pass"
          ? "Passed"
          : "Failed";

    rollVerification.push({
      bill,
      session,
      chamber: ch,
      date: htmlMeta.dateISO,
      voteHeaderId: vhId,
      motion,
      printedQuestion: htmlMeta.question,
      kind,
      votesUrl: rollCallUrl(vhId),
      journalLabel: htmlMeta.journalLabel,
      journalUrl: htmlMeta.journalUrl,
      officialTally: [htmlMeta.pubYes, htmlMeta.pubNo, htmlMeta.pubAbsent + notVoting],
      officialTallyDetail: { Yea: htmlMeta.pubYes, Nay: htmlMeta.pubNo, Absent: htmlMeta.pubAbsent, "Not Voting": notVoting },
      recomputedTally: [yes, no, absent + notVoting],
      memberRows: rcJson.length,
      lopsided,
      verified,
    });

    if (lopsided) {
      lopsidedRollsSkipped++;
      continue;
    }

    const voteMap = {};
    const members = {};
    for (const row of rcJson) {
      const pidNum = String(row.PersonID || "").trim();
      if (!pidNum) {
        unrecognizedNames.push({ bill, chamber: ch, vhId, name: row.MemberName });
        continue;
      }
      const vw = (row.MemberVote || "").trim();
      const code = /^Yea$/i.test(vw) ? "Y" : /^Nay$/i.test(vw) ? "N" : "A";
      const mKey = ch + ":" + pidNum;
      if (members[mKey]) throw new Error("Duplicate member key " + mKey + " in rc-" + vhId);
      members[mKey] = code;
      totalChamberVoteRows++;

      const person = peopleById.get(pidNum);
      if (person) {
        const cleanFirst = (person.FirstName || "").trim();
        const suffix = (person.NameSuffix || "").trim();
        const fullLabel = [cleanFirst, (person.LastName || "").trim(), suffix].filter(Boolean).join(" ") + " (" + (person.District || "") + ")";
        memberNames[mKey] = fullLabel;
      } else {
        memberNames[mKey] = (row.MemberName || "").trim();
      }

      const prof = personIdToProfile[ch].get(pidNum);
      if (prof) {
        if (voteMap[prof.id]) ambiguousNames.push({ bill, chamber: ch, vhId, id: prof.id, name: row.MemberName });
        voteMap[prof.id] = code;
        matchedActiveVoteRows++;
        matched[ch].add(prof.id);
      } else {
        const prev = nonRoster[ch].get(mKey) || {
          personId: pidNum,
          memberKey: mKey,
          name: memberNames[mKey],
          terminationReason: person ? (person.TerminationReason || "").trim() : "",
          kind: person && (person.TerminationReason || "").trim()
            ? "resigned 2025-2026 " + (ch === "S" ? "senator" : "representative")
            : "non-roster " + (ch === "S" ? "senator" : "representative"),
          votes: 0,
        };
        prev.votes++;
        nonRoster[ch].set(mKey, prev);
      }
    }

    rollsOut.push({
      b: bill,
      s: session,
      c: ch,
      d: htmlMeta.dateISO,
      vk: bill.replace(/[^A-Za-z0-9]+/g, "") + "_" + htmlMeta.dateISO.replace(/-/g, "") + "_" + ch + "_rc" + vhId,
      m: motion,
      r: resultLabel,
      t: [yes, no, absent + notVoting],
      u: rollCallUrl(vhId),
      v: Object.fromEntries(Object.entries(voteMap).sort((a, z) => a[0].localeCompare(z[0]))),
      members: Object.fromEntries(Object.entries(members).sort((a, z) => a[0].localeCompare(z[0]))),
    });
  }

  if (unrecognizedNames.length || ambiguousNames.length) {
    throw new Error("Name matching issues: " + JSON.stringify({ unrecognizedNames, ambiguousNames }));
  }

  const votesOut = {
    state: "VT",
    stateName: "Vermont",
    legislature: "Vermont General Assembly",
    session: SESSION_LABEL,
    source: SOURCE,
    bills: billsMeta,
    rolls: rollsOut,
    memberNames: Object.fromEntries(Object.entries(memberNames).sort((a, z) => a[0].localeCompare(z[0]))),
  };

  const unmatchedSenate = roster.senate.filter((s) => !matched.S.has(s.id)).map((s) => s.id);
  const unmatchedHouse = roster.house.filter((h) => !matched.H.has(h.id)).map((h) => h.id);
  const profiledVotes = {};
  for (const p of [...roster.senate, ...roster.house]) {
    const rows = rollsOut.filter((r) => Object.prototype.hasOwnProperty.call(r.v, p.id));
    const person = profileToPerson.get(p.id);
    profiledVotes[p.id] = {
      name: p.name,
      office: p.office,
      district: p.district,
      personId: person ? String(person.PersonID) : null,
      rollCalls: rows.length,
      yes: rows.filter((r) => r.v[p.id] === "Y").length,
      no: rows.filter((r) => r.v[p.id] === "N").length,
      notVoting: rows.filter((r) => r.v[p.id] === "A").length,
    };
  }

  const memberRowsStored = rollsOut.reduce((a, r) => a + Object.keys(r.members).length, 0);
  const enactedSigned = billsFile.bills.filter((b) => /^Enacted \(signed by Governor/.test(b.outcome)).length;
  const enactedNoSig = billsFile.bills.filter((b) => /^Enacted \(became law without/.test(b.outcome)).length;
  const constAmend = billsFile.bills.filter((b) => /^Adopted by Senate and House/.test(b.outcome)).length;
  const vetoedCount = billsFile.bills.filter((b) => /^Vetoed by Governor/.test(b.outcome)).length;

  const auditOut = {
    state: "VT",
    stateName: "Vermont",
    legislature: "Vermont General Assembly",
    session: SESSION_LABEL,
    allTalliesVerified: rollVerification.every(
      (r) => r.verified === true && r.officialTally.every((x, i) => x === r.recomputedTally[i])
    ),
    unrecognizedNames,
    ambiguousNames,
    counts: {
      curatedBills: billsFile.bills.length,
      enactedByGovernorSignature: enactedSigned,
      enactedWithoutGovernorSignature: enactedNoSig,
      adoptedConstitutionalProposals: constAmend,
      vetoedByGovernor: vetoedCount,
      selectedRolls: rollVerification.length,
      countingRolls: rollsOut.length,
      senateRolls: rollsOut.filter((r) => r.c === "S").length,
      houseRolls: rollsOut.filter((r) => r.c === "H").length,
      lopsidedRollsSkipped,
      totalChamberVoteRows,
      memberRowsStored,
      matchedActiveVoteRows,
      activeSenateRoster: roster.senate.length,
      matchedActiveSenators: matched.S.size,
      activeHouseRoster: roster.house.length,
      matchedActiveHouse: matched.H.size,
      activeProfiledLegislators: roster.senate.length + roster.house.length,
      matchedActiveProfiledLegislators: matched.S.size + matched.H.size,
      nonRosterSenateVoters: nonRoster.S.size,
      nonRosterHouseVoters: nonRoster.H.size,
    },
    unmatchedActiveRoster: { senate: unmatchedSenate, house: unmatchedHouse },
    profiledLegislators: profiledVotes,
    nonRosterVoters: {
      senate: [...nonRoster.S.values()].sort((a, b) => a.name.localeCompare(b.name)),
      house: [...nonRoster.H.values()].sort((a, b) => a.name.localeCompare(b.name)),
    },
    fullChamberRows: {
      note: "Every member row from each counting official Vermont General Assembly roll call JSON (bill/loadBillRollCallDetails/2026/{VoteHeaderID}) is stored in the roll's 'members' map in db/vt-legislature-votes.json ('S:<PersonID>' or 'H:<PersonID>' -> Y/N/A), with official names and districts in 'memberNames'. All 180 active profiled Vermont legislators are matched into 'v'; the 9 resigned 2025-2026 members are preserved in 'members'/'memberNames'. In Vermont, many bills pass one chamber by voice vote; where both chambers held a roll call, both are verified and any lopsided roll (<10% minority) is logged in rollVerification and skipped from counting rolls.",
    },
    candidateProfilesOnRollCalls: [],
    rollVerification,
  };

  fs.writeFileSync(path.join(ROOT, "db/vt-legislature-votes.json"), JSON.stringify(votesOut, null, 1) + "\n");
  fs.writeFileSync(path.join(ROOT, "db/vt-legislature-audit.json"), JSON.stringify(auditOut, null, 1) + "\n");

  console.log("Built db/vt-legislature-votes.json and db/vt-legislature-audit.json:");
  console.log(JSON.stringify(auditOut.counts, null, 2));
  console.log("allTalliesVerified:", auditOut.allTalliesVerified);
  console.log("unmatchedActiveRoster:", auditOut.unmatchedActiveRoster);
}

main();
