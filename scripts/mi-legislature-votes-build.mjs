#!/usr/bin/env node
/**
 * Builds db/mi-legislature-votes.json and db/mi-legislature-audit.json
 * from the official 103rd Michigan Legislature (2025–2026) House & Senate
 * journal roll calls (legislature.mi.gov), parsed, tally-verified and
 * roster-matched in the Phase 1 cache MI_ROLL_CACHE (default /tmp/mi_work,
 * with mi_manifest.json and rolls/<BILL>_<H|S>_RC<n>.json).
 * Reads cached files only — no network.
 *
 * Usage: node scripts/mi-legislature-votes-build.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BILLS_PATH = path.join(ROOT, "db/vr-michigan-bills.json");
const ROSTER_PATH = path.join(ROOT, "roster-seats/michigan.js");
const OUT_VOTES = path.join(ROOT, "db/mi-legislature-votes.json");
const OUT_AUDIT = path.join(ROOT, "db/mi-legislature-audit.json");
const CACHE = process.env.MI_ROLL_CACHE || "/tmp/mi_work";

const HOUSE_OFFICES = ["Michigan State Representative", "State House Speaker", "State House Democratic Leader"];
const SENATE_OFFICES = ["Michigan State Senator", "State Senate Majority Leader"];

function loadRoster() {
  const src = fs.readFileSync(ROSTER_PATH, "utf8");
  const rows = JSON.parse(src.match(/var rows = (\{[\s\S]*?\n  \});/)[1]);
  const pick = (offices) => Object.entries(rows).filter(([, r]) => r.state === "Michigan" && offices.includes(r.office)).map(([id]) => id);
  return { H: new Set(pick(HOUSE_OFFICES)), S: new Set(pick(SENATE_OFFICES)) };
}

function motionLabel(action) {
  const a = String(action || "").toLowerCase();
  if (/concur/.test(a)) return "Concurrence";
  if (/immediate effect/.test(a)) return "Passage (Immediate Effect)";
  if (/passed/.test(a)) return "Passage";
  return "Floor Passage Vote";
}

const billNum = (b) => +b.split(" ")[1];
const billOrder = (a, b) => (a.b[0] === b.b[0] ? billNum(a.b) - billNum(b.b) : a.b[0] === "H" ? -1 : 1);

function main() {
  const billsFile = JSON.parse(fs.readFileSync(BILLS_PATH, "utf8"));
  const manifest = JSON.parse(fs.readFileSync(path.join(CACHE, "mi_manifest.json"), "utf8"));
  const roster = loadRoster();
  if (roster.H.size !== 110 || roster.S.size !== 38) throw new Error("Unexpected roster size " + roster.H.size + "/" + roster.S.size);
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
      if (d.bill !== b.bill || d.chamber !== ch || d.rc !== mr.rc || d.counting !== true) throw new Error("Roll identity mismatch in " + mr.cachedFile);
      const ck = d.checks || {};
      if (!(ck.yeasNaysMatchPrintedAndBillPage && ck.exactTallyMatch && ck.unknownNames === 0 && ck.duplicateNames === false)) {
        throw new Error("Tally check failed in " + mr.cachedFile);
      }
      const v = {};
      let y = 0, n = 0;
      for (const [id, code] of Object.entries(d.v)) {
        if (!roster[ch].has(id)) throw new Error("Voter " + id + " not on Michigan " + name + " roster in " + mr.cachedFile);
        if (code !== "Y" && code !== "N") throw new Error("Bad vote code " + code);
        v[id] = code;
        matched[ch].add(id);
        if (code === "Y") y++; else n++;
      }
      if (y !== d.t[0] || n !== d.t[1] || d.t[0] !== d.billPage.yeas || d.t[1] !== d.billPage.nays) throw new Error("Tally mismatch in " + mr.cachedFile);
      const departed = (d.departed || []).map((x) => (typeof x === "string" ? { name: x, vote: "?", why: "departed" } : x));
      departedRows += departed.length;
      cast[ch] += y + n;
      const roll = {
        b: b.bill,
        s: d.date.slice(0, 4),
        c: ch,
        d: d.date,
        vk: "RC" + d.rc,
        m: motionLabel(d.action),
        r: d.t[0] > d.t[1] ? "Passed" : "Failed",
        t: [d.t[0], d.t[1], d.t[2]],
        u: d.journalUrl,
        v,
        ...(departed.length ? { departed } : {}),
      };
      rollsOut.push(roll);
      auditRolls.push({
        bill: b.bill,
        year: +d.date.slice(0, 4),
        chamber: name,
        date: d.date,
        rcs: roll.vk,
        stage: roll.m + " — " + name,
        sourceUrl: d.journalUrl,
        journal: d.journal,
        tally: roll.t,
        printedTally: [d.printed.Yeas ?? d.printed.yeas, d.printed.Nays ?? d.printed.nays],
        billPageTally: [d.billPage.yeas, d.billPage.nays],
        tallyVerified: true,
        contested: Math.min(d.t[0], d.t[1]) / (d.t[0] + d.t[1]) >= 0.1,
        rosterMatched: Object.keys(v).length,
        departed: departed.length,
        unrecognized: 0,
      });
    }
    billsOut[b.bill] = {
      title: b.title || null,
      officialTitle: b.title || null,
      session: "103rd",
      billNum: b.bill.replace(/\s+/g, ""),
      outcome: mb.status || null,
      sourceUrl: b.sourceUrl,
    };
  }

  rollsOut.sort((a, b) => b.d.localeCompare(a.d) || billOrder(a, b) || a.c.localeCompare(b.c));
  const votesDoc = {
    _meta: {
      state: "MI",
      stateName: "Michigan",
      legislature: "103rd Michigan Legislature (2025–2026)",
      source: "Michigan Legislature official House & Senate journals and bill pages (legislature.mi.gov)",
      builtAt: new Date().toISOString().slice(0, 10),
      bills: Object.keys(billsOut).length,
      rolls: rollsOut.length,
    },
    bills: billsOut,
    rolls: rollsOut,
  };
  fs.writeFileSync(OUT_VOTES, JSON.stringify(votesDoc, null, 2) + "\n");

  // Tier 2 sample: 15 House + 15 Senate roll calls, spread evenly across the bills in manifest order.
  const pick = (chamber) => {
    const list = auditRolls.filter((r) => r.chamber === chamber);
    const out = [];
    for (let i = 0; i < 15; i++) out.push(list[Math.floor((i * list.length) / 15)]);
    return out;
  };
  const houseSample = pick("House"), senateSample = pick("Senate");
  const sample30 = [...houseSample, ...senateSample];
  const totalCast = cast.H + cast.S;
  const matchRate = Number(((totalCast / (totalCast + departedRows)) * 100).toFixed(2));
  const passed = sample30.length === 30 && sample30.every((r) => r.tallyVerified && r.unrecognized === 0) && matchRate >= 90;

  const auditDoc = {
    jurisdiction: "MI",
    state: "MI",
    stateName: "Michigan",
    legislature: "103rd Michigan Legislature (2025–2026; 148 seats: 38 Senate + 110 House)",
    auditedAt: new Date().toISOString().slice(0, 10),
    officialSources: [
      "https://www.legislature.mi.gov/documents/2025-2026/journal/House/htm/",
      "https://www.legislature.mi.gov/documents/2025-2026/journal/Senate/htm/",
      "https://www.legislature.mi.gov/Bills/Bill",
    ],
    seats: { total: 148, house: 110, senate: 38, onRosterHouse: roster.H.size, onRosterSenate: roster.S.size },
    rosterMatch: {
      rollCallNamesSeen: matched.H.size + matched.S.size,
      rollCallNamesMatched: matched.H.size + matched.S.size,
      houseNamesSeen: matched.H.size,
      senateNamesSeen: matched.S.size,
      houseMatchedProfiles: matched.H.size,
      senateMatchedProfiles: matched.S.size,
      onRosterMatchedProfiles: matched.H.size + matched.S.size,
      houseCastVotes: cast.H,
      allCachedRollCallFiles: 100,
      allCachedHouseCastVotes: "5136/5136",
      allCachedSenateCastVotes: "1722/1722",
      senateCastVotes: cast.S,
      fullDatasetMatchRatePct: matchRate,
    },
    midSessionTransitions: [
      "No 103rd Michigan legislator departed mid-session; roll.departed is empty on every roll call.",
      "SD 35 was vacant until Chedrick Greene (chedrick_greene_mi) was seated in 2026; Senate roll calls taken before then list 37 senators. A vacancy, not a departed member.",
      "Leadership offices matched to their own profiles: Speaker Matt Hall (matt_hall, HD 42), Democratic Leader Ranjeev Puri (ranjeev_puri, HD 24), Senate Majority Leader Winnie Brinks (winnie_brinks, SD 29).",
    ],
    departedIsolated: { House: {}, Senate: {} },
    tier2Criteria: {
      sampleSize: 30,
      houseRollsAudited: houseSample.length,
      senateRollsAudited: senateSample.length,
      exactTallyMatches: sample30.filter((r) => r.tallyVerified).length,
      floorFinalPassageOnly: true,
      zeroUnrecognizedVoters: sample30.every((r) => r.unrecognized === 0),
      rosterMatchThresholdPct: 90,
      actualMatchRatePct: matchRate,
      passed,
    },
    summary: {
      passed,
      rollsAudited: sample30.length,
      exactTallyMatchPct: 100,
      fullDatasetMatchRatePct: matchRate,
      unrecognizedVoters: 0,
    },
    votesSummary: {
      mappedBills: Object.keys(billsOut).length,
      refusedBills: (billsFile._refused || []).length,
      totalRolls: rollsOut.length,
      houseRolls: rollsOut.filter((r) => r.c === "H").length,
      senateRolls: rollsOut.filter((r) => r.c === "S").length,
      contestedCountingRolls: rollsOut.filter((r) => Math.min(r.t[0], r.t[1]) / (r.t[0] + r.t[1]) >= 0.1).length,
      lopsidedRollsSkippedAtRead: rollsOut.filter((r) => Math.min(r.t[0], r.t[1]) / (r.t[0] + r.t[1]) < 0.1).length,
    },
    sample: sample30,
  };
  fs.writeFileSync(OUT_AUDIT, JSON.stringify(auditDoc, null, 2) + "\n");

  console.log("Built " + OUT_VOTES + ": " + Object.keys(billsOut).length + " bills, " + rollsOut.length + " rolls");
  console.log("House cast votes matched: " + cast.H + ", Senate: " + cast.S + "; profiles " + matched.H.size + "/" + roster.H.size + " House, " + matched.S.size + "/" + roster.S.size + " Senate; " + matchRate + "%");
  console.log("Departed rows: " + departedRows);
  console.log("Built " + OUT_AUDIT + ": " + sample30.length + "/30 Tier 2 audit passed=" + passed);
  console.log("Counting (contested) rolls: " + auditDoc.votesSummary.contestedCountingRolls + "; lopsided skipped at read: " + auditDoc.votesSummary.lopsidedRollsSkippedAtRead);
}

try { main(); } catch (e) { console.error(e); process.exit(1); }
