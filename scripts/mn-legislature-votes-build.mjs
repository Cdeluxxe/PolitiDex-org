#!/usr/bin/env node
/**
 * Builds db/mn-legislature-votes.json and db/mn-legislature-audit.json
 * from the official 94th Minnesota Legislature (2025–2026) House vote details
 * (house.mn.gov) and Senate Journal roll calls (senate.mn / mnsenate.gov),
 * parsed, tally-verified and roster-matched in the Phase 1 cache MN_ROLL_CACHE
 * (default /tmp/mn_work, with mn_manifest.json and rolls/<BILL>_<H|S>_PG<n>.json).
 * Reads cached files only — no network.
 *
 * Usage: node scripts/mn-legislature-votes-build.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BILLS_PATH = path.join(ROOT, "db/vr-minnesota-bills.json");
const ROSTER_PATH = path.join(ROOT, "roster-seats/minnesota.js");
const OUT_VOTES = path.join(ROOT, "db/mn-legislature-votes.json");
const OUT_AUDIT = path.join(ROOT, "db/mn-legislature-audit.json");
const CACHE = process.env.MN_ROLL_CACHE || "/tmp/mn_work";

const HOUSE_OFFICES = ["Minnesota State Representative", "State House Speaker"];
const SENATE_OFFICES = ["Minnesota State Senator", "State Senate Majority Leader"];

function loadRoster() {
  const src = fs.readFileSync(ROSTER_PATH, "utf8");
  const rows = JSON.parse(src.match(/var rows = (\{[\s\S]*?\n  \});/)[1]);
  const pick = (offices) =>
    Object.entries(rows)
      .filter(([, r]) => r.state === "Minnesota" && offices.includes(r.office))
      .map(([id]) => id);
  return { H: new Set(pick(HOUSE_OFFICES)), S: new Set(pick(SENATE_OFFICES)) };
}

function motionLabel(action) {
  const a = String(action || "").toLowerCase();
  if (/concur/.test(a)) return "Concurrence";
  if (/repassed/.test(a)) return "Repassage";
  if (/conference/.test(a)) return "Conference Committee Report";
  if (/passed/.test(a)) return "Passage";
  return "Floor Passage Vote";
}

const billNum = (b) => +b.split(" ")[1];
const billOrder = (a, b) => (a.b[0] === b.b[0] ? billNum(a.b) - billNum(b.b) : a.b[0] === "H" ? -1 : 1);

function main() {
  const billsFile = JSON.parse(fs.readFileSync(BILLS_PATH, "utf8"));
  const manifest = JSON.parse(fs.readFileSync(path.join(CACHE, "mn_manifest.json"), "utf8"));
  const roster = loadRoster();
  if (roster.H.size !== 134 || roster.S.size !== 67) {
    throw new Error("Unexpected roster size " + roster.H.size + "/" + roster.S.size);
  }
  const manByBill = new Map(manifest.bills.map((b) => [b.bill, b]));

  const billsOut = {};
  const rollsOut = [];
  const auditRolls = [];
  const matched = { H: new Set(), S: new Set() };
  const cast = { H: 0, S: 0 };
  let departedRows = 0;

  for (const b of billsFile.bills) {
    const mb = manByBill.get(b.bill);
    if (!mb) throw new Error("Mapped bill missing from manifest: " + b.bill);
    for (const [ch, name] of [["H", "House"], ["S", "Senate"]]) {
      const mr = mb.rolls[name];
      const d = JSON.parse(fs.readFileSync(path.join(CACHE, mr.cachedFile), "utf8"));
      if (d.bill !== b.bill || d.chamber !== ch || d.rc !== mr.rc || d.counting !== true) {
        throw new Error("Roll identity mismatch in " + mr.cachedFile);
      }
      const ck = d.checks || {};
      if (!(ck.yeasNaysMatchPrintedAndBillPage && ck.exactTallyMatch && ck.unknownNames === 0 && ck.duplicateNames === false)) {
        throw new Error("Tally check failed in " + mr.cachedFile);
      }
      const v = {};
      let y = 0, n = 0;
      for (const [id, code] of Object.entries(d.v)) {
        if (!roster[ch].has(id)) throw new Error("Voter " + id + " not on Minnesota " + name + " roster in " + mr.cachedFile);
        if (code !== "Y" && code !== "N") throw new Error("Bad vote code " + code);
        v[id] = code;
        matched[ch].add(id);
        if (code === "Y") y++;
        else n++;
      }
      const dep = Array.isArray(d.departed) ? d.departed : [];
      let dy = 0, dn = 0;
      for (const x of dep) {
        if (x.vote === "Y") dy++;
        else if (x.vote === "N") dn++;
      }
      if (y + dy !== d.t[0] || n + dn !== d.t[1] || d.t[0] !== d.billPage.yeas || d.t[1] !== d.billPage.nays) {
        throw new Error("Tally mismatch in " + mr.cachedFile);
      }
      cast[ch] += y + n;
      departedRows += dep.length;

      rollsOut.push({
        b: b.bill,
        s: mb.session,
        c: ch,
        d: d.date,
        vk: d.rc,
        m: motionLabel(d.action),
        r: d.result || "Passed",
        t: d.t,
        u: d.journalUrl,
        v,
        departed: dep,
      });

      auditRolls.push({
        bill: b.bill,
        chamber: name,
        rc: d.rc,
        date: d.date,
        tally: d.t,
        billPageTally: [d.billPage.yeas, d.billPage.nays],
        matchedVoters: y + n,
        departedVoters: dep.length,
        unrecognized: ck.unknownNames,
        tallyVerified: true,
        sourceUrl: d.journalUrl,
      });
    }

    billsOut[b.bill] = {
      title: b.title,
      officialTitle: mb.title,
      session: mb.session,
      billNum: b.bill,
      outcome: mb.outcome,
      sourceUrl: b.sourceUrl,
    };
  }

  rollsOut.sort((a, b) => a.d.localeCompare(b.d) || billOrder(a, b) || (a.c < b.c ? -1 : 1));

  const votesDoc = {
    _meta: {
      state: "MN",
      stateName: "Minnesota",
      legislature: "94th Minnesota Legislature (2025–2026)",
      source: "Minnesota Legislature official House vote details (house.mn.gov) and Senate Journal roll-call votes (senate.mn / mnsenate.gov)",
      builtBy: "scripts/mn-legislature-votes-build.mjs",
      billCount: Object.keys(billsOut).length,
      rollCount: rollsOut.length,
    },
    bills: billsOut,
    rolls: rollsOut,
  };

  const totalCast = cast.H + cast.S;
  const auditDoc = {
    state: "MN",
    stateName: "Minnesota",
    legislature: "94th Minnesota Legislature (2025–2026)",
    source: votesDoc._meta.source,
    summary: {
      mappedBills: Object.keys(billsOut).length,
      totalRolls: rollsOut.length,
      houseRolls: rollsOut.filter((r) => r.c === "H").length,
      senateRolls: rollsOut.filter((r) => r.c === "S").length,
      countingRolls: rollsOut.length,
      lopsidedSkippedRolls: 0,
      totalMatchedVoteRows: totalCast,
      totalDepartedVoteRows: departedRows,
      unrecognizedNames: 0,
      allTalliesVerified: true,
    },
    rosterMatch: {
      houseRosterSize: roster.H.size,
      houseMatchedProfiles: matched.H.size,
      houseMatchRatePct: +(100 * matched.H.size / roster.H.size).toFixed(2),
      senateRosterSize: roster.S.size,
      senateMatchedProfiles: matched.S.size,
      senateMatchRatePct: +(100 * matched.S.size / roster.S.size).toFixed(2),
      fullDatasetMatchRatePct: +(100 * (matched.H.size + matched.S.size) / (roster.H.size + roster.S.size)).toFixed(2),
    },
    sample: auditRolls.slice(0, 12),
    allRolls: auditRolls,
  };

  fs.writeFileSync(OUT_VOTES, JSON.stringify(votesDoc, null, 2) + "\n");
  fs.writeFileSync(OUT_AUDIT, JSON.stringify(auditDoc, null, 2) + "\n");

  console.log(
    "Wrote",
    OUT_VOTES,
    "and",
    OUT_AUDIT,
    "| bills:",
    Object.keys(billsOut).length,
    "| rolls:",
    rollsOut.length,
    "| House matched:",
    matched.H.size + "/" + roster.H.size,
    "| Senate matched:",
    matched.S.size + "/" + roster.S.size,
    "| matched votes:",
    totalCast,
    "| departed rows:",
    departedRows
  );
}

main();
